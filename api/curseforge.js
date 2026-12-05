/**
 * CurseForge 搜索代理
 *
 * 浏览器不能直接调 CurseForge：API Key 必须放在服务端。
 * 这里只做「搜索」的转发，不代理文件下载，避免被当成下载站。
 *
 * 支持两个版本：
 *   edition=java     Java 版，gameId 固定 432
 *   edition=bedrock  基岩版，gameId 与 classId 在 /v1/games 里按名字查
 *
 * 环境变量：CFBENBNB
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
    classes: {}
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

async function cfGet(path, key, ms = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);

    try {
        return await fetch(`${CF_BASE}${path}`, {
            headers: {
                "x-api-key": key,
                Accept: "application/json"
            },
            signal: controller.signal
        });
    } finally {
        clearTimeout(timer);
    }
}

/* 找基岩版的 gameId 和各个分类的 classId */
async function loadBedrock(key) {
    if (bedrockCache.gameId && Date.now() - bedrockCache.at < 86400000) {
        return bedrockCache;
    }

    let gameId = 0;

    /* 游戏列表分页，逐页找名字里带 bedrock 的那条 */
    for (let page = 0; page < 6; page += 1) {

        const res = await cfGet(`/games?index=${page * 50}&pageSize=50`, key);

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
        const res = await cfGet(`/categories?gameId=${gameId}`, key);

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

module.exports = async function handler(req, res) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
    res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");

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
        try {
            bedrock = await loadBedrock(key);
        } catch (err) {
            const aborted = err && err.name === "AbortError";

            res.status(aborted ? 504 : 502).json({
                error: aborted ? "timeout" : "network",
                message: aborted
                    ? "CurseForge 响应超时"
                    : "无法读取 CurseForge 游戏目录"
            });
            return;
        }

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

    /* 调试用：看看基岩版被解析成了哪些 id */
    if (q.probe) {
        res.status(200).json({
            edition,
            gameId,
            classes: bedrock ? bedrock.classes : {},
            available: bedrock ? Object.keys(bedrock.classes) : [],
            allClasses: bedrock ? bedrock.allClasses : []
        });
        return;
    }

    const params = new URLSearchParams({
        gameId: String(gameId),
        index: String(index),
        pageSize: String(pageSize),
        sortOrder: "desc",
        sortField: String(SORT_FIELD[sort] || 2)
    });

    if (search) {
        params.set("searchFilter", search);
    }

    if (classId) {
        params.set("classId", String(classId));
    }

    if (version) {
        params.set("gameVersion", version);
    }

    /* 基岩版没有加载器概念，忽略这个筛选 */
    if (edition === "java" && JAVA_LOADER_TYPE[loader]) {
        params.set("modLoaderType", String(JAVA_LOADER_TYPE[loader]));
    }

    try {
        const upstream = await cfGet(
            `/mods/search?${params.toString()}`,
            key
        );

        if (!upstream.ok) {
            const detail = await upstream.text();

            res.status(upstream.status).json({
                error: "upstream_error",
                status: upstream.status,
                message: detail.slice(0, 300)
            });
            return;
        }

        const data = await upstream.json();

        const items = (data.data || []).map((mod) => {
            const loaders = new Set();

            (mod.latestFilesIndexes || []).forEach((f) => {
                if (LOADER_NAME[f.modLoader]) {
                    loaders.add(LOADER_NAME[f.modLoader]);
                }
            });

            const fallback = edition === "bedrock"
                ? `https://www.curseforge.com/minecraft-bedrock/${
                    (bedrock.classes[type] && bedrock.classes[type].slug) ||
                    "addons"
                }/${mod.slug}`
                : `https://www.curseforge.com/minecraft/mc-mods/${mod.slug}`;

            return {
                id: mod.id,
                slug: mod.slug,
                name: mod.name,
                summary: mod.summary || "",
                icon: (mod.logo && (mod.logo.thumbnailUrl || mod.logo.url)) || "",
                downloads: mod.downloadCount || 0,
                updated: mod.dateModified || "",
                url: mod.links && mod.links.websiteUrl
                    ? mod.links.websiteUrl
                    : fallback,
                categories: (mod.categories || [])
                    .map((c) => c.name)
                    .slice(0, 3),
                loaders: Array.from(loaders).slice(0, 3)
            };
        });

        res.status(200).json({
            edition,
            items,
            types: bedrock ? Object.keys(bedrock.classes) : [],
            total: (data.pagination && data.pagination.totalCount) || items.length
        });
    } catch (err) {
        const aborted = err && err.name === "AbortError";

        res.status(aborted ? 504 : 502).json({
            error: aborted ? "timeout" : "network",
            message: aborted
                ? "CurseForge 响应超时"
                : "无法连接 CurseForge"
        });
    }
};
