/**
 * CurseForge 搜索代理
 *
 * 浏览器不能直接调 CurseForge：API Key 必须放在服务端。
 * 这里只做「搜索」的转发，不代理文件下载，避免被当成下载站。
 *
 * 环境变量：CFBENBNB
 */

const CF_BASE = "https://api.curseforge.com/v1";

const GAME_ID = 432; // Minecraft

/* 前端排序值 -> CurseForge sortField
   1 推荐 / 2 热度 / 3 最近更新 / 6 总下载 / 11 发布日期 */
const SORT_FIELD = {
    relevance: 2,
    downloads: 6,
    follows: 2,
    updated: 3,
    newest: 11
};

/* 项目类型 -> classId */
const CLASS_ID = {
    mod: 6,
    modpack: 4471,
    resourcepack: 12,
    shader: 6552,
    world: 17
};

/* 加载器 -> modLoaderType */
const LOADER_TYPE = {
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

function pickInt(value, fallback) {
    const n = parseInt(value, 10);
    return Number.isFinite(n) ? n : fallback;
}

function clamp(n, min, max) {
    return Math.min(Math.max(n, min), max);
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
    const type = String(q.type || "mod");
    const loader = String(q.loader || "");
    const version = String(q.version || "").slice(0, 20);
    const sort = String(q.sort || "relevance");

    const index = clamp(pickInt(q.index, 0), 0, 5000);
    const pageSize = clamp(pickInt(q.limit, 20), 1, 50);

    const params = new URLSearchParams({
        gameId: String(GAME_ID),
        index: String(index),
        pageSize: String(pageSize),
        sortOrder: "desc",
        sortField: String(SORT_FIELD[sort] || 2)
    });

    if (search) {
        params.set("searchFilter", search);
    }

    if (CLASS_ID[type]) {
        params.set("classId", String(CLASS_ID[type]));
    }

    if (version) {
        params.set("gameVersion", version);
    }

    if (LOADER_TYPE[loader]) {
        params.set("modLoaderType", String(LOADER_TYPE[loader]));
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
        const upstream = await fetch(
            `${CF_BASE}/mods/search?${params.toString()}`,
            {
                headers: {
                    "x-api-key": key,
                    Accept: "application/json"
                },
                signal: controller.signal
            }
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
                    : `https://www.curseforge.com/minecraft/mc-mods/${mod.slug}`,
                categories: (mod.categories || [])
                    .map((c) => c.name)
                    .slice(0, 3),
                loaders: Array.from(loaders).slice(0, 3)
            };
        });

        res.status(200).json({
            items,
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
    } finally {
        clearTimeout(timer);
    }
};
