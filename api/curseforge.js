/**
 * CurseForge 代理
 *
 * 浏览器不能直接调 CurseForge：API Key 必须放在服务端。
 * 这里只转发查询，不代理文件下载，避免被当成下载站。
 *
 * 支持的动作（?action=）：
 *   search   搜索（默认），参数 q/type/loader/version/sort/edition/index/limit
 *   project  项目详情，参数 id
 *   files    文件列表，参数 id/index/limit
 *   mods     批量项目信息，参数 ids（逗号分隔，最多 20 个），给依赖用
 *   probe    自检，看基岩版解析出来的 gameId 与分类
 *
 * 版本：
 *   edition=java     Java 版，gameId 固定 432
 *   edition=bedrock  基岩版，gameId 与 classId 在 /v1/games 里按名字查
 *
 * 环境变量：CFBENBNB，可选 CF_BEDROCK_GAME_ID
 */

const CF_BASE = "https://api.curseforge.com/v1";

/* Java 版是公开常量，基岩版没有，只能运行时查 */
const GAME_JAVA = 432;

/* 前端排序值 -> CurseForge sortField
   1 推荐 / 2 热度 / 3 最近更新 / 6 总下载 / 11 发布日期 */
const SORT_FIELD = {
    relevance: 2,
    downloads: 6,
    follows: 2,
    updated: 3,
    newest: 11
};

/* Java 版：项目类型 -> classId */
const JAVA_CLASS_ID = {
    mod: 6,
    modpack: 4471,
    resourcepack: 12,
    shader: 6552,
    world: 17
};

/* Java 版：加载器 -> modLoaderType */
const JAVA_LOADER_TYPE = {
    forge: 1,
    fabric: 4,
    quilt: 5,
    neoforge: 6
};

const LOADER_NAME = {
    1: "Forge",
    2: "Cauldron",
    3: "LiteLoader",
    4: "Fabric",
    5: "Quilt",
    6: "NeoForge"
};

/* 基岩版：类型 -> 分类名匹配。顺序有意义，先匹配到的先用 */
const BEDROCK_CLASS_MATCH = [
    ["addon", /add-?ons?/i],
    ["texturepack", /texture/i],
    ["world", /worlds?/i],
    ["skin", /skins?/i],
    ["seed", /seeds?/i]
];

/* 基岩版目录只查一次，实例内缓存一天 */
let bedrockCache = {
    at: 0,
    gameId: 0,
    classes: {},
    allClasses: []
};

/* 万一 /v1/games 里查不到，可以在环境变量里直接指定 */
const BEDROCK_GAME_ENV = parseInt(process.env.CF_BEDROCK_GAME_ID, 10);

function pickInt(value, fallback) {
    const n = parseInt(value, 10);
    return Number.isFinite(n) ? n : fallback;
}

function clamp(n, min, max) {
    return Math.min(Math.max(n, min), max);
}

async function cfFetch(path, key, options = {}, ms = 9000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);

    try {
        return await fetch(`${CF_BASE}${path}`, {
            ...options,
            headers: {
                "x-api-key": key,
                Accept: "application/json",
                ...(options.body ? { "Content-Type": "application/json" } : {})
            },
            signal: controller.signal
        });
    } finally {
        clearTimeout(timer);
    }
}

async function cfJson(path, key, options) {
    const res = await cfFetch(path, key, options);

    if (!res.ok) {
        const detail = await res.text();
        const err = new Error(detail.slice(0, 200) || `HTTP ${res.status}`);
        err.status = res.status;
        throw err;
    }

    const body = await res.json();

    return body.data;
}

/* 找基岩版的 gameId 和各个分类的 classId */
async function loadBedrock(key) {
    if (bedrockCache.gameId && Date.now() - bedrockCache.at < 86400000) {
        return bedrockCache;
    }

    let gameId = 0;

    /* 游戏列表分页，逐页找名字里带 bedrock 的那条 */
    for (let page = 0; page < 6; page += 1) {

        const res = await cfFetch(`/games?index=${page * 50}&pageSize=50`, key);

        if (!res.ok) {
            throw new Error("games HTTP " + res.status);
        }

        const list = (await res.json()).data || [];

        const hit = list.find((g) =>
            /bedrock/i.test(`${g.slug || ""} ${g.name || ""}`)
        );

        if (hit) {
            gameId = hit.id;
            break;
        }

        if (list.length < 50) break;
    }

    /* 查不到就用环境变量兜底 */
    if (!gameId && Number.isFinite(BEDROCK_GAME_ENV)) {
        gameId = BEDROCK_GAME_ENV;
    }

    const classes = {};
    const allClasses = [];

    if (gameId) {
        const res = await cfFetch(`/categories?gameId=${gameId}`, key);

        if (res.ok) {
            const cats = (await res.json()).data || [];

            /* isClass 为真的条目本身就是一个大类，id 即 classId */
            const heads = cats.filter((c) => c.isClass);

            heads.forEach((c) => {
                allClasses.push({
                    id: c.id,
                    name: c.name || "",
                    slug: c.slug || ""
                });
            });

            heads.forEach((c) => {
                const label = `${c.name || ""} ${c.slug || ""}`;

                BEDROCK_CLASS_MATCH.forEach(([type, pattern]) => {
                    if (!classes[type] && pattern.test(label)) {
                        classes[type] = {
                            id: c.id,
                            slug: c.slug || ""
                        };
                    }
                });
            });

            /* 大类没匹配上的，再从普通分类的 classId 兜一层 */
            cats.filter((c) => !c.isClass && c.classId).forEach((c) => {
                const label = `${c.name || ""} ${c.slug || ""}`;

                BEDROCK_CLASS_MATCH.forEach(([type, pattern]) => {
                    if (!classes[type] && pattern.test(label)) {
                        const parent = heads.find((h) => h.id === c.classId);

                        classes[type] = {
                            id: c.classId,
                            slug: parent ? parent.slug || "" : ""
                        };
                    }
                });
            });
        }
    }

    bedrockCache = { at: Date.now(), gameId, classes, allClasses };

    return bedrockCache;
}

/* 判断一个项目属于 Java 还是基岩 */
async function editionOf(gameId, key) {
    if (gameId === GAME_JAVA) return "java";

    try {
        const info = await loadBedrock(key);
        return info.gameId === gameId ? "bedrock" : "java";
    } catch (err) {
        return "java";
    }
}

/* ===========================
   版本归纳
=========================== */

function versionWeight(v) {
    const parts = String(v).split(".").map((n) => parseInt(n, 10) || 0);

    return (parts[0] || 0) * 1000000 +
        (parts[1] || 0) * 1000 +
        (parts[2] || 0);
}

function sortVersionsDesc(list) {
    return list
        .slice()
        .sort((a, b) => versionWeight(b) - versionWeight(a));
}

/* 项目支持哪些游戏版本：从最新文件索引里取，去掉快照 */
function collectVersions(indexes) {
    const seen = new Set();

    (indexes || []).forEach((f) => {
        const v = f.gameVersion;

        if (v && /^\d+\.\d+/.test(v)) {
            seen.add(v);
        }
    });

    return sortVersionsDesc(Array.from(seen));
}

/* 卡片上显示的范围：3 个以内直接列，多了给区间 */
function rangeLabel(list) {
    if (!list.length) return "";
    if (list.length <= 3) return list.join(" / ");

    return `${list[list.length - 1]} – ${list[0]}`;
}

function normalizeMod(mod, edition) {
    const versions = collectVersions(mod.latestFilesIndexes);

    const loaders = new Set();

    (mod.latestFilesIndexes || []).forEach((f) => {
        if (LOADER_NAME[f.modLoader]) {
            loaders.add(LOADER_NAME[f.modLoader]);
        }
    });

    return {
        id: mod.id,
        slug: mod.slug,
        name: mod.name,
        summary: mod.summary || "",
        icon: (mod.logo && (mod.logo.thumbnailUrl || mod.logo.url)) || "",
        downloads: mod.downloadCount || 0,
        updated: mod.dateModified || "",
        created: mod.dateCreated || "",
        url: (mod.links && mod.links.websiteUrl) ||
            `https://www.curseforge.com/minecraft/mc-mods/${mod.slug}`,
        categories: (mod.categories || []).map((c) => c.name).slice(0, 4),
        authors: (mod.authors || []).map((a) => a.name).slice(0, 4),
        loaders: Array.from(loaders).slice(0, 3),
        versions: versions.slice(0, 8),
        versionRange: rangeLabel(versions),
        versionTotal: versions.length,
        edition
    };
}

function normalizeFile(file) {
    const versions = [];
    const loaders = [];

    (file.gameVersions || []).forEach((v) => {
        if (/^\d+\.\d+/.test(v)) {
            versions.push(v);
        } else {
            loaders.push(v);
        }
    });

    return {
        id: file.id,
        name: file.displayName || file.fileName || "",
        fileName: file.fileName || "",
        releaseType: file.releaseType || 1,
        date: file.fileDate || "",
        size: file.fileLength || 0,
        downloads: file.downloadCount || 0,
        url: file.downloadUrl || "",
        pageUrl: `https://www.curseforge.com/projects/${file.modId}/files/${file.id}`,
        versions: sortVersionsDesc(versions),
        loaders,
        dependencies: (file.dependencies || []).map((d) => ({
            modId: d.modId,
            relation: d.relationType
        }))
    };
}

/* ===========================
   各个动作
=========================== */

async function handleSearch(q, key, res) {
    const search = String(q.q || "").slice(0, 100);
    const type = String(q.type || "");
    const loader = String(q.loader || "");
    const version = String(q.version || "").slice(0, 20);
    const sort = String(q.sort || "relevance");
    const edition = String(q.edition || "java") === "bedrock"
        ? "bedrock"
        : "java";

    const index = clamp(pickInt(q.index, 0), 0, 5000);
    const pageSize = clamp(pickInt(q.limit, 20), 1, 50);

    let gameId = GAME_JAVA;
    let classId = JAVA_CLASS_ID[type] || 0;
    let bedrock = null;

    if (edition === "bedrock") {
        bedrock = await loadBedrock(key);

        if (!bedrock.gameId) {
            res.status(404).json({
                error: "no_bedrock",
                message: "CurseForge 没有返回基岩版目录"
            });
            return;
        }

        gameId = bedrock.gameId;
        classId = bedrock.classes[type] ? bedrock.classes[type].id : 0;
    }

    const params = new URLSearchParams({
        gameId: String(gameId),
        index: String(index),
        pageSize: String(pageSize),
        sortOrder: "desc",
        sortField: String(SORT_FIELD[sort] || 2)
    });

    if (search) params.set("searchFilter", search);
    if (classId) params.set("classId", String(classId));
    if (version) params.set("gameVersion", version);

    /* 基岩版没有加载器概念，忽略这个筛选 */
    if (edition === "java" && JAVA_LOADER_TYPE[loader]) {
        params.set("modLoaderType", String(JAVA_LOADER_TYPE[loader]));
    }

    const data = await cfJson(`/mods/search?${params.toString()}`, key);

    const items = (data || []).map((mod) => normalizeMod(mod, edition));

    res.status(200).json({
        edition,
        items,
        types: bedrock ? Object.keys(bedrock.classes) : [],
        total: (data.pagination && data.pagination.totalCount) || items.length
    });
}

async function handleProject(q, key, res) {
    const id = pickInt(q.id, 0);

    if (!id) {
        res.status(400).json({ error: "bad_id", message: "缺少项目 id" });
        return;
    }

    const mod = await cfJson(`/mods/${id}`, key);

    if (!mod) {
        res.status(404).json({ error: "not_found", message: "项目不存在" });
        return;
    }

    const edition = await editionOf(mod.gameId, key);
    const base = normalizeMod(mod, edition);

    base.screenshots = (mod.screenshots || [])
        .map((s) => ({
            title: s.title || "",
            thumb: s.thumbnailUrl || s.url || "",
            url: s.url || ""
        }))
        .slice(0, 8);

    base.body = mod.description || "";
    base.links = {
        site: (mod.links && mod.links.websiteUrl) || "",
        source: (mod.links && mod.links.sourceUrl) || "",
        issues: (mod.links && mod.links.issuesUrl) || "",
        wiki: (mod.links && mod.links.wikiUrl) || ""
    };
    base.classId = mod.classId || 0;

    res.status(200).json(base);
}

async function handleFiles(q, key, res) {
    const id = pickInt(q.id, 0);

    if (!id) {
        res.status(400).json({ error: "bad_id", message: "缺少项目 id" });
        return;
    }

    const index = clamp(pickInt(q.index, 0), 0, 5000);
    const pageSize = clamp(pickInt(q.limit, 50), 1, 50);

    const params = new URLSearchParams({
        index: String(index),
        pageSize: String(pageSize)
    });

    const version = String(q.version || "").slice(0, 20);
    if (version) params.set("gameVersion", version);

    const files = await cfJson(`/mods/${id}/files?${params.toString()}`, key);

    res.status(200).json({
        items: (files || []).map(normalizeFile)
    });
}

async function handleMods(q, key, res) {
    const ids = String(q.ids || "")
        .split(",")
        .map((n) => parseInt(n, 10))
        .filter((n) => Number.isFinite(n))
        .slice(0, 20);

    if (!ids.length) {
        res.status(400).json({ error: "bad_ids", message: "缺少 modIds" });
        return;
    }

    const mods = await cfJson("/mods", key, {
        method: "POST",
        body: JSON.stringify({ modIds: ids })
    });

    res.status(200).json({
        items: (mods || []).map((mod) => ({
            id: mod.id,
            name: mod.name,
            slug: mod.slug,
            summary: mod.summary || "",
            icon: (mod.logo && (mod.logo.thumbnailUrl || mod.logo.url)) || "",
            downloads: mod.downloadCount || 0,
            url: (mod.links && mod.links.websiteUrl) || ""
        }))
    });
}

module.exports = async function handler(req, res) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
    res.setHeader("Cache-Control", "public, max-age=600, s-maxage=600");

    if (req.method === "OPTIONS") {
        res.status(204).end();
        return;
    }

    const key = process.env.CFBENBNB;

    if (!key) {
        res.status(500).json({
            error: "missing_key",
            message: "服务端没有配置 CFBENBNB"
        });
        return;
    }

    const q = req.query || {};
    const action = String(q.action || "search");

    try {
        if (action === "project") {
            await handleProject(q, key, res);
            return;
        }

        if (action === "files") {
            await handleFiles(q, key, res);
            return;
        }

        if (action === "mods") {
            await handleMods(q, key, res);
            return;
        }

        if (action === "probe") {
            const info = await loadBedrock(key);

            res.status(200).json({
                edition: "bedrock",
                gameId: info.gameId,
                classes: info.classes,
                available: Object.keys(info.classes),
                allClasses: info.allClasses
            });
            return;
        }

        await handleSearch(q, key, res);
    } catch (err) {
        const aborted = err && err.name === "AbortError";
        const status = err && err.status ? err.status : (aborted ? 504 : 502);

        res.status(status).json({
            error: aborted ? "timeout" : "upstream",
            message: aborted
                ? "CurseForge 响应超时"
                : (err && err.message) || "无法连接 CurseForge"
        });
    }
};
