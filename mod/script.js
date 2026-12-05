const API_BASE =
    "https://api.modrinth.com/v2";

/* CurseForge 走同源代理，Key 只存在服务端 */
const CF_API =
    "/api/curseforge";

/* 版本偏好，存在浏览器本地 */
const PREF_KEY =
    "bucket.mc.pref";

const VERSION_CACHE =
    "bucket.mc.versions";

const LOADER_LABEL = {
    forge: "Forge",
    fabric: "Fabric",
    neoforge: "NeoForge",
    quilt: "Quilt"
};

function loaderName(value) {

    return LOADER_LABEL[value] || value || "";
}

const state = {
    source: "modrinth",
    edition: "java"
};

/* 类型下拉跟着版本换一套 */
const JAVA_TYPES = [
    ["", "全部类型"],
    ["mod", "模组"],
    ["modpack", "整合包"]
];

const BEDROCK_TYPES = [
    ["", "全部类型"],
    ["addon", "附加包"],
    ["world", "世界"],
    ["texturepack", "材质包"],
    ["skin", "皮肤"],
    ["seed", "种子"]
];

/* 基岩版版本号是 1.21.94 这种三段式，
   Modrinth 的版本标签是 Java 的，基岩版只能自带一份 */
const BEDROCK_VERSIONS = [
    "1.21.90", "1.21.80", "1.21.70", "1.21.60", "1.21.50",
    "1.21.40", "1.21.30", "1.21.20", "1.21.0",
    "1.20.80", "1.20.60", "1.20.50", "1.20.40", "1.20.30",
    "1.20.10", "1.20.0",
    "1.19.80", "1.19.60", "1.19.50", "1.19.40", "1.19.30",
    "1.19.20", "1.19.10", "1.19.0",
    "1.18.30", "1.18.10"
];

/* Java 版本下拉的 HTML，切到基岩版再切回来要还原 */
let javaVersionHtml = "";

/* 基岩版到底有哪些大类，以接口返回为准 */
let bedrockAvailable = null;

let bedrockProbed = false;

const resultsEl =
    document.getElementById("results");

const countEl =
    document.getElementById("resultCount");

/* ===========================
   本地缓存
   接口有调用额度，同一份数据短时间内不重复请求
=========================== */

const CACHE_PREFIX = "bucket.cache.";

/* 过期时间：搜索 10 分钟，详情与文件 6 小时 */
const TTL_SEARCH = 10 * 60 * 1000;

const TTL_DETAIL = 6 * 60 * 60 * 1000;

function cacheRead(key, ttl) {

    try {

        const raw =
            localStorage.getItem(CACHE_PREFIX + key);

        if (!raw) return null;

        const box = JSON.parse(raw);

        if (!box || typeof box.at !== "number") return null;

        if (Date.now() - box.at > ttl) {

            localStorage.removeItem(CACHE_PREFIX + key);

            return null;
        }

        return box.data;

    } catch (err) {
        return null;
    }
}

function cacheWrite(key, data) {

    const payload = JSON.stringify({
        at: Date.now(),
        data
    });

    try {

        localStorage.setItem(CACHE_PREFIX + key, payload);

    } catch (err) {

        /* 配额满了：先清掉过期的，还不行就整片清掉再写一次 */
        pruneCache(false);

        try {

            localStorage.setItem(CACHE_PREFIX + key, payload);

        } catch (e) {

            pruneCache(true);
        }
    }
}

function pruneCache(all) {

    try {

        const now = Date.now();

        Object.keys(localStorage).forEach(key => {

            if (!key.startsWith(CACHE_PREFIX)) return;

            if (all) {

                localStorage.removeItem(key);
                return;
            }

            let box = null;

            try {
                box = JSON.parse(localStorage.getItem(key));
            } catch (e) {
                box = null;
            }

            if (!box || now - box.at > TTL_DETAIL) {

                localStorage.removeItem(key);
            }
        });

    } catch (err) {
        /* 隐私模式下没有 localStorage，忽略 */
    }
}

/* 带缓存的请求：只缓存成功结果，失败照常返回 */
async function cfRequest(params, ttl) {

    const url =
        `${CF_API}?${params.toString()}`;

    const hit =
        cacheRead(url, ttl);

    if (hit) {

        return { ok: true, data: hit, cached: true };
    }

    const response =
        await fetch(url);

    const data =
        await response.json().catch(() => ({}));

    if (response.ok) {

        cacheWrite(url, data);
    }

    return {
        ok: response.ok,
        status: response.status,
        data
    };
}

/* 版本排序与范围，卡片和详情页共用 */
function versionWeight(v) {

    const parts =
        String(v).split(".")
            .map(n => parseInt(n, 10) || 0);

    return (parts[0] || 0) * 1000000 +
        (parts[1] || 0) * 1000 +
        (parts[2] || 0);
}

function sortVersionsDesc(list) {

    return (list || [])
        .slice()
        .sort((a, b) => versionWeight(b) - versionWeight(a));
}

function versionRangeText(list) {

    const clean =
        (list || []).filter(v => /^\d+\.\d+/.test(v));

    if (!clean.length) return "";

    const sorted =
        sortVersionsDesc(clean);

    if (sorted.length <= 3) {

        return sorted.join(" / ");
    }

    return `${sorted[sorted.length - 1]} – ${sorted[0]}`;
}

/* ===========================
   搜索入口
=========================== */

async function searchProjects() {

    const query =
        document
        .getElementById("searchInput")
        ?.value
        ?.trim();

    const projectType =
        document
        .getElementById("projectType")
        ?.value || "";

    const loader =
        document
        .getElementById("loader")
        ?.value || "";

    const version =
        document
        .getElementById("mcVersion")
        ?.value || "";

    const sortBy =
        document
        .getElementById("sortBy")
        ?.value || "relevance";

    if (!query) {

        renderEmpty(
            "请输入搜索关键词"
        );

        return;
    }

    renderLoading();

    if (state.source === "curseforge") {

        searchCurseForge({
            query,
            projectType,
            loader,
            version,
            sortBy
        });

        return;
    }

    try {

        const facets = [];

        if (projectType) {

            facets.push(
                [`project_type:${projectType}`]
            );
        }

        if (loader) {

            facets.push(
                [`categories:${loader}`]
            );
        }

        if (version) {

            facets.push(
                [`versions:${version}`]
            );
        }

        const url =
            `${API_BASE}/search?query=` +
            encodeURIComponent(query) +
            `&limit=50` +
            `&index=${sortBy}` +
            `&facets=` +
            encodeURIComponent(
                JSON.stringify(facets)
            );

        const response =
            await fetch(url);

        if (!response.ok) {
            throw new Error(
                "HTTP " + response.status
            );
        }

        const data =
            await response.json();

        renderResults(data);

        maybeShowDefaultHint(
            version,
            loader
        );

    } catch (err) {

        console.error(err);

        renderEmpty(
            "搜索失败"
        );
    }
}

/* ===========================
   游戏版本列表
=========================== */

/* 拉不到官方列表时的兜底，只保留近两年常用的 */
const FALLBACK_VERSIONS = [
    "1.21.8", "1.21.7", "1.21.6", "1.21.5",
    "1.21.4", "1.21.1",
    "1.20.6", "1.20.4", "1.20.1",
    "1.19.4", "1.19.2",
    "1.18.2", "1.16.5"
];

async function loadGameVersions() {

    const select =
        document.getElementById("mcVersion");

    if (!select) return;

    let list = null;

    try {

        const cached =
            sessionStorage.getItem(VERSION_CACHE);

        if (cached) {

            const parsed = JSON.parse(cached);

            const fresh =
                parsed &&
                Date.now() - parsed.at < 86400000;

            list = fresh ? parsed.list : null;
        }

    } catch (e) {
        list = null;
    }

    if (!list) {

        try {

            const response =
                await fetch(`${API_BASE}/tag/game_version`);

            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }

            list = await response.json();

            sessionStorage.setItem(
                VERSION_CACHE,
                JSON.stringify({
                    at: Date.now(),
                    list
                })
            );

        } catch (err) {

            console.warn("版本列表获取失败，用兜底列表", err);
            list = null;
        }
    }

    /* 只要正式版：快照版本几乎没有模组会标支持 */
    let versions =
        (list || [])
            .filter(v => v.version_type === "release")
            .sort((a, b) =>
                new Date(b.date) - new Date(a.date)
            )
            .map(v => v.version);

    if (!versions.length) {
        versions = FALLBACK_VERSIONS;
    }

    const groups = new Map();

    versions.forEach(version => {

        const key =
            version.split(".").slice(0, 2).join(".");

        if (!groups.has(key)) {
            groups.set(key, []);
        }

        groups.get(key).push(version);
    });

    select.innerHTML =
        `<option value="">全部版本</option>` +
        Array.from(groups)
            .map(([label, items]) => {

                const options =
                    items
                        .map(v => `<option>${v}</option>`)
                        .join("");

                return `<optgroup label="${label}">${options}</optgroup>`;
            })
            .join("");

    javaVersionHtml = select.innerHTML;

    if (state.edition === "bedrock") {

        select.innerHTML = bedrockVersionOptions();

    } else {

        applyDefaultFilters();
    }
}

/* ===========================
   版本（Java / 基岩）
=========================== */

function bedrockVersionOptions() {

    const groups = new Map();

    BEDROCK_VERSIONS.forEach(version => {

        const key =
            version.split(".").slice(0, 2).join(".");

        if (!groups.has(key)) {
            groups.set(key, []);
        }

        groups.get(key).push(version);
    });

    return `<option value="">全部版本</option>` +
        Array.from(groups)
            .map(([label, items]) => {

                const options =
                    items
                        .map(v => `<option>${v}</option>`)
                        .join("");

                return `<optgroup label="${label}">${options}</optgroup>`;
            })
            .join("");
}

/* 基岩版的类型以接口返回的大类为准，拿不到就全列出来 */
async function loadBedrockTypes() {

    if (bedrockProbed) return;

    bedrockProbed = true;

    try {

        const response =
            await fetch(`${CF_API}?probe=1&edition=bedrock`);

        const data =
            await response.json();

        if (
            Array.isArray(data.available) &&
            data.available.length
        ) {

            bedrockAvailable = data.available;
        }

    } catch (err) {

        console.warn("基岩版分类读取失败，先全列出来", err);
        return;
    }

    if (state.edition === "bedrock") {
        applyEditionUI();
    }
}

/* 换类型下拉、收起加载器、换版本列表 */
function applyEditionUI() {

    const bedrock =
        state.edition === "bedrock";

    const typeEl =
        document.getElementById("projectType");

    if (typeEl) {

        const list = bedrock
            ? BEDROCK_TYPES.filter(([value]) =>
                !value ||
                !bedrockAvailable ||
                bedrockAvailable.includes(value)
            )
            : JAVA_TYPES;

        const keep =
            typeEl.value;

        typeEl.innerHTML = list
            .map(([value, label]) =>
                `<option value="${value}">${label}</option>`
            )
            .join("");

        const stillThere =
            list.some(([value]) => value === keep);

        typeEl.value =
            stillThere ? keep : "";
    }

    const loaderEl =
        document.getElementById("loader");

    if (loaderEl) {

        loaderEl.hidden = bedrock;
        loaderEl.disabled = bedrock;

        if (bedrock) loaderEl.value = "";
    }

    const versionEl =
        document.getElementById("mcVersion");

    if (versionEl) {

        if (bedrock) {

            versionEl.innerHTML =
                bedrockVersionOptions();

        } else if (javaVersionHtml) {

            versionEl.innerHTML =
                javaVersionHtml;

            applyDefaultFilters();

        } else {

            /* 版本列表还没拉回来，补一次 */
            loadGameVersions();
        }
    }

    const input =
        document.getElementById("searchInput");

    if (input) {

        input.placeholder = bedrock
            ? "搜索附加包、世界、材质包..."
            : "搜索模组、整合包...";
    }
}

function setEdition(next) {

    if (next !== "bedrock" && next !== "java") return;
    if (next === state.edition) return;

    state.edition = next;

    document.querySelectorAll(".edition").forEach(button => {

        const on =
            button.dataset.edition === next;

        button.classList.toggle("is-on", on);
        button.setAttribute(
            "aria-selected",
            on ? "true" : "false"
        );
    });

    applyEditionUI();

    if (next === "bedrock") {
        loadBedrockTypes();
    }
}

function bindEditions() {

    document.querySelectorAll(".edition").forEach(button => {

        button.addEventListener("click", () => {

            const next =
                button.dataset.edition;

            if (!next || next === state.edition) return;

            setEdition(next);

            const input =
                document.getElementById("searchInput");

            if (input && input.value.trim()) {
                searchProjects();
            }
        });
    });
}

/* ===========================
   默认版本
=========================== */

function readPref() {

    try {

        const raw = localStorage.getItem(PREF_KEY);

        return raw ? JSON.parse(raw) : null;

    } catch (err) {
        return null;
    }
}

function writePref(pref) {

    try {

        localStorage.setItem(
            PREF_KEY,
            JSON.stringify(pref)
        );

    } catch (err) {
        /* 隐私模式下写不进去，忽略 */
    }
}

function describePref(pref) {

    if (!pref || !pref.version) return "";

    return pref.loader
        ? `${pref.version} · ${loaderName(pref.loader)}`
        : pref.version;
}

/* 打开页面时套用记住的版本 */
function applyDefaultFilters() {

    /* 基岩版没有这套版本记忆，直接不套用 */
    if (state.edition === "bedrock") {

        const chip =
            document.getElementById("prefChip");

        if (chip) chip.hidden = true;

        return;
    }

    const pref = readPref();

    const versionEl =
        document.getElementById("mcVersion");

    const loaderEl =
        document.getElementById("loader");

    if (pref && versionEl && pref.version) {

        const exists =
            Array.from(versionEl.options)
                .some(o => o.value === pref.version);

        if (exists) versionEl.value = pref.version;
    }

    if (pref && loaderEl && pref.loader) {
        loaderEl.value = pref.loader;
    }

    renderPrefChip();
}

function renderPrefChip() {

    const chip =
        document.getElementById("prefChip");

    if (!chip) return;

    const pref = readPref();

    if (!pref || !pref.version) {

        chip.hidden = true;
        return;
    }

    chip.hidden = false;
    chip.textContent =
        `默认 ${describePref(pref)} ✕`;
    chip.title = "点击清除默认版本";
}

/* 搜索后提示是否记住这次的选择 */
function maybeShowDefaultHint(version, loader) {

    const box =
        document.getElementById("defaultHint");

    if (!box) return;

    if (!version) {

        box.hidden = true;
        return;
    }

    const pref = readPref();

    const same =
        pref &&
        pref.version === version &&
        (pref.loader || "") === (loader || "");

    if (same) {

        box.hidden = true;
        return;
    }

    const text =
        document.getElementById("defaultHintText");

    if (text) {

        const label =
            loader ? " · " + loaderName(loader) : "";

        text.textContent = pref
            ? `当前是 ${version}${label}，要把默认改成这个吗？`
            : `以后都用 ${version}${label} 搜索？`;
    }

    box.dataset.version = version;
    box.dataset.loader = loader || "";
    box.hidden = false;
}

function bindDefaultHint() {

    const box =
        document.getElementById("defaultHint");

    if (!box) return;

    const save =
        document.getElementById("defaultHintSave");

    const close =
        document.getElementById("defaultHintClose");

    const chip =
        document.getElementById("prefChip");

    if (save) {

        save.addEventListener("click", () => {

            writePref({
                version: box.dataset.version || "",
                loader: box.dataset.loader || ""
            });

            box.hidden = true;
            renderPrefChip();
        });
    }

    if (close) {

        close.addEventListener("click", () => {
            box.hidden = true;
        });
    }

    if (chip) {

        chip.addEventListener("click", () => {

            try {
                localStorage.removeItem(PREF_KEY);
            } catch (err) {}

            const versionEl =
                document.getElementById("mcVersion");

            const loaderEl =
                document.getElementById("loader");

            if (versionEl) versionEl.value = "";
            if (loaderEl) loaderEl.value = "";

            renderPrefChip();
        });
    }
}

/* ===========================
   CurseForge 搜索
=========================== */

async function searchCurseForge(params) {

    const query =
        new URLSearchParams({
            q: params.query,
            type: params.projectType || "",
            loader: params.loader || "",
            version: params.version || "",
            sort: params.sortBy || "relevance",
            edition: state.edition,
            limit: "30"
        });

    try {

        const response =
            await cfRequest(query, TTL_SEARCH);

        const data =
            response.data || {};

        if (!response.ok) {

            if (data.error === "missing_key") {

                renderEmpty(
                    "CurseForge 还没配好 API Key"
                );

                return;
            }

            if (data.error === "no_bedrock") {

                renderEmpty(
                    "CurseForge 暂时读不到基岩版目录，先搜 Java 版"
                );

                return;
            }

            throw new Error(
                data.message || "HTTP " + response.status
            );        }

        renderCfResults(data);

        /* 版本记忆只对 Java 版有意义 */
        if (state.edition === "java") {

            maybeShowDefaultHint(
                params.version,
                params.loader
            );

        } else {

            const box =
                document.getElementById("defaultHint");

            if (box) box.hidden = true;
        }

    } catch (err) {

        console.error(err);

        renderEmpty(
            "CurseForge 搜索失败，稍后再试"
        );
    }
}

function renderCfResults(data) {

    if (!resultsEl) return;

    resultsEl.innerHTML = "";

    const items =
        data.items || [];

    const edition =
        data.edition === "bedrock" ? "bedrock" : "java";

    if (!items.length) {

        renderEmpty(
            "没有找到结果，换个关键词或去掉版本筛选"
        );

        return;
    }

    if (countEl) {

        countEl.textContent =
            `找到 ${items.length} 个结果 · CurseForge · ` +
            (edition === "bedrock" ? "基岩版" : "Java 版");
    }

    items.forEach(item => {

        resultsEl.appendChild(
            createCfCard(item, edition)
        );
    });
}

function createCfCard(item, edition) {

    const card =
        document.createElement("a");

    card.className = "project-card cf-card";
    card.href = `mod.html?cf=${item.id}`;

    const icon =
        document.createElement("img");

    icon.className = "project-icon";
    icon.src = item.icon || "";
    icon.alt = "";
    icon.loading = "lazy";

    icon.addEventListener("error", () => {
        icon.style.visibility = "hidden";
    });

    const body =
        document.createElement("div");

    body.className = "project-body";

    const top =
        document.createElement("div");

    top.className = "project-top";

    const title =
        document.createElement("h3");

    title.className = "project-title";
    title.textContent = item.name;

    const loaders =
        document.createElement("div");

    loaders.className = "project-loaders";

    top.append(title, loaders);

    const desc =
        document.createElement("div");

    desc.className = "project-desc";
    desc.textContent = item.summary;

    const meta =
        document.createElement("div");

    meta.className = "project-meta";

    const downloads =
        document.createElement("span");

    downloads.className = "downloads";
    downloads.textContent =
        "⬇ " + formatNumber(item.downloads || 0);

    const updated =
        document.createElement("span");

    updated.className = "updated";
    updated.textContent =
        "🕒 " + formatDate(item.updated);

    const versions =
        document.createElement("span");

    versions.className = "versions";
    versions.textContent =
        "📦 " + (item.versionRange || "版本未知");

    const from =
        document.createElement("span");

    from.className = "cf-from";
    from.textContent = "CurseForge";

    meta.append(downloads, updated, versions, from);

    const cats =
        document.createElement("div");

    cats.className = "project-categories";

    (item.categories || []).forEach(name => {

        const tag =
            document.createElement("span");

        tag.className = "tag";
        tag.textContent = name;

        cats.appendChild(tag);
    });

    (item.loaders || []).forEach(name => {

        const tag =
            document.createElement("span");

        tag.className = "tag tag-loader";
        tag.textContent = name;

        loaders.appendChild(tag);
    });

    /* 基岩版没有加载器，用一个标签说明这是哪边的项目 */
    if (edition === "bedrock") {

        const tag =
            document.createElement("span");

        tag.className = "tag tag-bedrock";
        tag.textContent = "基岩版";

        loaders.appendChild(tag);
    }

    body.append(top, desc, meta, cats);
    card.append(icon, body);

    return card;
}

/* ===========================
   加载动画
=========================== */

function runSearch(word) {

    const input =
        document.getElementById("searchInput");

    if (input) input.value = word;

    searchProjects();
}

function renderLoading() {

    const suggest =
        document.getElementById("suggest");

    if (suggest) suggest.hidden = true;

    if (!resultsEl) return;

    resultsEl.innerHTML = `
        <div class="loading">
            <div class="spinner"></div>
            <p style="margin-top:10px">
                正在搜索...
            </p>
        </div>
    `;
}

/* ===========================
   空状态
=========================== */

function renderEmpty(text) {

    if (!resultsEl) return;

    resultsEl.innerHTML = `
        <div class="empty">
            ${text}
        </div>
    `;

    if (countEl) {

        countEl.textContent =
            text;
    }
}

/* ===========================
   搜索结果
=========================== */

function renderResults(data) {

    if (!resultsEl) return;

    resultsEl.innerHTML = "";

    const hits =
        data.hits || [];

    if (!hits.length) {

        renderEmpty(
            "没有找到结果"
        );

        return;
    }

    if (countEl) {

        countEl.textContent =
            `找到 ${hits.length} 个结果`;
    }

    hits.forEach(project => {

        const card =
            createProjectCard(project);

        resultsEl.appendChild(card);

    });
}

/* ===========================
   卡片生成
=========================== */

function createProjectCard(project) {

    const template =
        document.getElementById(
            "projectCardTemplate"
        );

    const node =
        template.content
        .cloneNode(true);

    const card =
        node.querySelector(
            ".project-card"
        );

    const icon =
        node.querySelector(
            ".project-icon"
        );

    const title =
        node.querySelector(
            ".project-title"
        );

    const desc =
        node.querySelector(
            ".project-desc"
        );

    const downloads =
        node.querySelector(
            ".downloads"
        );

    const updated =
        node.querySelector(
            ".updated"
        );

    const categories =
        node.querySelector(
            ".project-categories"
        );

    const loaders =
        node.querySelector(
            ".project-loaders"
        );

    icon.src =
        project.icon_url ||
        "";

    title.textContent =
        project.title;

    desc.textContent =
        project.description ||
        "";

    downloads.textContent =
        "⬇ " +
        formatNumber(
            project.downloads || 0
        );

    updated.textContent =
        "🕒 " +
        formatDate(
            project.date_modified
        );

    const tags =
        project.categories || [];

    /* 支持的游戏版本范围，直接放在卡片上 */
    const meta =
        node.querySelector(".project-meta");

    const range =
        versionRangeText(project.versions);

    if (meta && range) {

        const span =
            document.createElement("span");

        span.className = "versions";
        span.textContent = "📦 " + range;

        meta.appendChild(span);
    }

    tags.forEach(tag => {

        const span =
            document.createElement(
                "span"
            );

        span.className =
            "tag";

        span.textContent =
            tag;

        categories.appendChild(
            span
        );

    });

    renderLoaders(
        loaders,
        tags
    );

    card.onclick = () => {

        location.href =
            `mod.html?id=${project.project_id}`;

    };

    return node;
}

/* ===========================
   Loader标签
=========================== */

function renderLoaders(
    container,
    tags
) {

    const supported = [
        "fabric",
        "forge",
        "neoforge",
        "quilt"
    ];

    supported.forEach(loader => {

        if (
            tags.includes(loader)
        ) {

            const badge =
                document.createElement(
                    "span"
                );

            badge.className =
                "loader-badge";

            badge.textContent =
                loader;

            container.appendChild(
                badge
            );
        }

    });
}

/* ===========================
   数字格式化
=========================== */

function formatNumber(num) {

    return Number(num)
        .toLocaleString(
            "zh-CN"
        );
}

/* ===========================
   日期格式化
=========================== */

function formatDate(date) {

    if (!date) return "";

    const d =
        new Date(date);

    return d.toLocaleDateString(
        "zh-CN"
    );
}

/* ===========================
   CurseForge 详情
=========================== */

async function loadCfDetail(id) {

    const container =
        document.getElementById("modDetail");

    if (!container) return;

    container.innerHTML = `
        <div class="loading">
            <div class="spinner"></div>
            <p>加载中...</p>
        </div>
    `;

    try {

        const [projectRes, filesRes] =
            await Promise.all([
                cfRequest(
                    new URLSearchParams({ action: "project", id }),
                    TTL_DETAIL
                ),
                cfRequest(
                    new URLSearchParams({ action: "files", id, limit: "50" }),
                    TTL_DETAIL
                )
            ]);

        if (!projectRes.ok) {

            throw new Error(
                (projectRes.data && projectRes.data.message) ||
                "HTTP " + projectRes.status
            );
        }

        const files =
            (filesRes.ok && filesRes.data.items) || [];

        renderCfDetail(
            container,
            projectRes.data,
            files
        );

    } catch (err) {

        console.error(err);

        container.innerHTML = `
            <div class="empty">
                加载失败，稍后再试
            </div>
        `;
    }
}

function renderCfDetail(
    container,
    project,
    files
) {

    const categories =
        (project.categories || [])
            .map(name => `<span class="tag">${escapeHtml(name)}</span>`)
            .join("");

    const badge =
        project.edition === "bedrock"
            ? `<span class="tag tag-bedrock">基岩版</span>`
            : "";

    const chips = [];

    if ((project.authors || []).length) {

        chips.push(`
            <span class="meta-chip">
                👤 ${escapeHtml(project.authors.join(" / "))}
            </span>
        `);
    }

    chips.push(`
        <span class="meta-chip">
            ⬇ ${formatNumber(project.downloads || 0)}
        </span>
    `);

    if (project.updated) {

        chips.push(`
            <span class="meta-chip">
                🕒 ${formatDate(project.updated)}
            </span>
        `);
    }

    const links =
        project.links || {};

    const versionSet =
        new Set();

    files.forEach(file => {
        (file.versions || []).forEach(v => versionSet.add(v));
    });

    const allVersions =
        sortVersionsDesc(Array.from(versionSet));

    const versionChips =
        allVersions.length
            ? allVersions
                .map(v => `<span class="tag">${escapeHtml(v)}</span>`)
                .join("")
            : `<span class="version-none">作者没标版本，以文件列表为准</span>`;

    container.innerHTML = `

    <div class="hero">

        <div class="hero-top">

            <img
                class="hero-icon"
                src="${escapeHtml(project.icon || "")}"
                alt=""
                onerror="this.style.visibility='hidden'"
            >

            <div class="hero-info">

                <div class="hero-title">
                    ${escapeHtml(project.name)}
                    ${badge}
                </div>

                <div class="hero-desc">
                    ${escapeHtml(project.summary || "")}
                </div>

                <div class="hero-meta">
                    ${chips.join("")}
                </div>

                <div
                    class="project-categories"
                    style="margin-top:15px"
                >
                    ${categories}
                </div>

                <div class="cf-links">

                    <a
                        class="ghost-btn"
                        href="${escapeHtml(links.site || project.url || "")}"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        CurseForge 原站 ↗
                    </a>

                    ${links.source ? `
                    <a
                        class="ghost-btn"
                        href="${escapeHtml(links.source)}"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        源码
                    </a>` : ""}

                    ${links.issues ? `
                    <a
                        class="ghost-btn"
                        href="${escapeHtml(links.issues)}"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        问题反馈
                    </a>` : ""}

                </div>

            </div>

        </div>

    </div>

    <div class="section">

        <div class="section-title">
            支持版本
        </div>

        <div class="version-tags">
            ${versionChips}
        </div>

    </div>

    <div class="section" id="cfBodySection"></div>

    <div class="section">

        <div class="section-title">
            文件下载
        </div>

        <div id="cfFileList"></div>

    </div>

    <div class="section">

        <div class="section-title">
            依赖
        </div>

        <div id="cfDepList">
            <div class="loading">
                正在整理依赖...
            </div>
        </div>

    </div>

    `;

    /* 简介是作者写的 HTML，先过滤再插进页面 */
    const bodySection =
        container.querySelector("#cfBodySection");

    const bodyHtml =
        sanitizeHtml(project.body || "");

    if (bodyHtml.trim()) {

        bodySection.innerHTML = `
            <div class="section-title">
                简介
            </div>

            <div class="cf-body">
                ${bodyHtml}
            </div>
        `;

        /* 简介里的图片挂了就收起来，别留破图标 */
        bodySection.querySelectorAll("img").forEach(img => {

            img.addEventListener("error", () => img.remove());
        });

    } else {

        bodySection.remove();
    }

    renderCfFiles(
        container.querySelector("#cfFileList"),
        files
    );

    renderCfDependencies(
        container.querySelector("#cfDepList"),
        files
    );
}

/* 只留结构，去掉脚本、内联事件和 javascript: 链接 */
function sanitizeHtml(html) {

    if (!html) return "";

    const doc =
        new DOMParser().parseFromString(
            `<div>${html}</div>`,
            "text/html"
        );

    const root =
        doc.body.firstChild;

    if (!root) return "";

    root.querySelectorAll(
        "script,style,iframe,object,embed,link,meta,form,input,button,textarea,select"
    ).forEach(node => node.remove());

    root.querySelectorAll("*").forEach(el => {

        Array.from(el.attributes).forEach(attr => {

            const name =
                attr.name.toLowerCase();

            const value =
                attr.value || "";

            if (name.startsWith("on")) {

                el.removeAttribute(attr.name);
            }

            if (
                (name === "href" || name === "src") &&
                /^\s*javascript:/i.test(value)
            ) {

                el.removeAttribute(attr.name);
            }
        });
    });

    return root.innerHTML;
}

/* ===========================
   CurseForge 文件列表
=========================== */

function formatSize(bytes) {

    const n = Number(bytes) || 0;

    if (!n) return "";

    if (n >= 1024 * 1024) {
        return (n / 1024 / 1024).toFixed(1) + " MB";
    }

    if (n >= 1024) {
        return Math.round(n / 1024) + " KB";
    }

    return n + " B";
}

const RELEASE_LABEL = {
    1: { key: "release", label: "正式版" },
    2: { key: "beta", label: "测试版" },
    3: { key: "alpha", label: "预览版" }
};

function renderCfFiles(container, files) {

    if (!container) return;

    if (!files.length) {

        container.innerHTML = `
            <div class="empty">
                没有可下载文件
            </div>
        `;

        return;
    }

    const versions = [];
    const loaders = [];

    files.forEach(file => {

        (file.versions || []).forEach(v => {
            if (!versions.includes(v)) versions.push(v);
        });

        (file.loaders || []).forEach(l => {
            if (!loaders.includes(l)) loaders.push(l);
        });
    });

    const sorted =
        sortVersionsDesc(versions);

    container.innerHTML = `

        <div class="version-filter">

            <label>
                <span>版本</span>

                <select id="cfVersion">
                    <option value="">全部</option>
                    ${sorted.map(v => `<option>${escapeHtml(v)}</option>`).join("")}
                </select>
            </label>

            ${loaders.length ? `
            <label>
                <span>加载器</span>

                <select id="cfLoader">
                    <option value="">全部</option>
                    ${loaders.map(l => `<option>${escapeHtml(l)}</option>`).join("")}
                </select>
            </label>` : ""}

            <span class="version-count" id="cfCount"></span>

        </div>

        <div id="cfFileItems"></div>
    `;

    const versionSel =
        container.querySelector("#cfVersion");

    const loaderSel =
        container.querySelector("#cfLoader");

    /* 默认选中记住的版本，省得每次重选 */
    const pref =
        readPref();

    if (pref && versionSel) {

        const has =
            Array.from(versionSel.options)
                .some(o => o.value === pref.version);

        if (has) versionSel.value = pref.version;
    }

    if (pref && loaderSel && pref.loader) {

        const label =
            loaderName(pref.loader);

        const has =
            Array.from(loaderSel.options)
                .some(o => o.value === label);

        if (has) loaderSel.value = label;
    }

    const paint = () => {

        paintCfFiles(
            container,
            files,
            versionSel ? versionSel.value : "",
            loaderSel ? loaderSel.value : ""
        );
    };

    if (versionSel) versionSel.addEventListener("change", paint);
    if (loaderSel) loaderSel.addEventListener("change", paint);

    paint();
}

function paintCfFiles(
    container,
    files,
    version,
    loader
) {

    const box =
        container.querySelector("#cfFileItems");

    if (!box) return;

    let list = files;

    if (version) {

        list = list.filter(f =>
            (f.versions || []).includes(version)
        );
    }

    if (loader) {

        list = list.filter(f =>
            (f.loaders || []).includes(loader)
        );
    }

    const count =
        container.querySelector("#cfCount");

    if (count) {

        count.textContent =
            list.length ? `${list.length} 个文件` : "";
    }

    if (!list.length) {

        box.innerHTML = `
            <div class="empty">
                这个版本下没有文件，换个版本或加载器看看
            </div>
        `;

        return;
    }

    const LIMIT = 30;

    const shown =
        list.slice(0, LIMIT);

    const html =
        shown.map(file => {

            const type =
                RELEASE_LABEL[file.releaseType] ||
                RELEASE_LABEL[1];

            const shownVersions =
                (file.versions || []).slice(0, 3);

            const rest =
                (file.versions || []).length - shownVersions.length;

            const versionTags =
                shownVersions
                    .map(v => `<span class="tag">${escapeHtml(v)}</span>`)
                    .join("") +
                (rest > 0
                    ? `<span class="tag tag-more">+${rest}</span>`
                    : "");

            const loaderTags =
                (file.loaders || [])
                    .map(l => `<span class="tag tag-loader">${escapeHtml(l)}</span>`)
                    .join("");

            const href =
                file.url || file.pageUrl || "#";

            const label =
                file.url ? "下载" : "原站";

            return `

            <div class="version-card">

                <div class="version-info">

                    <div class="version-name">
                        ${escapeHtml(file.name || file.fileName)}
                    </div>

                    <div class="version-meta">

                        <span class="tag tag-${type.key}">
                            ${type.label}
                        </span>

                        ${loaderTags}
                        ${versionTags}

                        <span class="file-size">
                            ${formatSize(file.size)}
                        </span>

                    </div>

                </div>

                <a
                    class="download-btn"
                    href="${escapeHtml(href)}"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    ${label}
                </a>

            </div>

            `;
        })
        .join("");

    const more =
        list.length > LIMIT
            ? `<p class="version-more">
                  共 ${list.length} 个文件，这里只列最近 ${LIMIT} 个。
               </p>`
            : "";

    box.innerHTML = `
        <div class="version-list">
            ${html}
        </div>
        ${more}
    `;
}

/* ===========================
   CurseForge 依赖
=========================== */

const RELATION_LABEL = {
    2: "可选",
    3: "必需",
    5: "不兼容"
};

async function renderCfDependencies(container, files) {

    if (!container) return;

    const map = new Map();

    files.forEach(file => {

        (file.dependencies || []).forEach(dep => {

            if (!dep.modId || !RELATION_LABEL[dep.relation]) return;

            const current =
                map.get(dep.modId) || {
                    relation: dep.relation,
                    versions: new Set()
                };

            /* 同一个依赖有的文件标必需、有的标可选，按必需算 */
            if (dep.relation === 3) {
                current.relation = 3;
            }

            (file.versions || []).forEach(v => {
                current.versions.add(v);
            });

            map.set(dep.modId, current);
        });
    });

    if (!map.size) {

        container.innerHTML = `
            <div class="empty">
                作者没有标注依赖
            </div>
        `;

        return;
    }

    const ids =
        Array.from(map.keys()).slice(0, 20);

    let info = {};

    try {

        const res =
            await cfRequest(
                new URLSearchParams({
                    action: "mods",
                    ids: ids.join(",")
                }),
                TTL_DETAIL
            );

        if (res.ok) {

            (res.data.items || []).forEach(mod => {
                info[mod.id] = mod;
            });
        }

    } catch (err) {

        console.warn("依赖信息读取失败", err);
    }

    const cards =
        ids.map(id => {

            const dep =
                map.get(id);

            const mod =
                info[id] || {
                    name: `项目 ${id}`,
                    icon: "",
                    summary: ""
                };

            const versions =
                sortVersionsDesc(Array.from(dep.versions));

            const shown =
                versions.slice(0, 4);

            const rest =
                versions.length - shown.length;

            const versionText =
                versions.length
                    ? "适用 " +
                      shown.map(v => escapeHtml(v)).join(" · ") +
                      (rest > 0 ? ` +${rest}` : "")
                    : "";

            return `

            <a
                class="dependency-card"
                href="mod.html?cf=${id}"
            >

                <img
                    src="${escapeHtml(mod.icon || "")}"
                    alt=""
                    onerror="this.style.visibility='hidden'"
                >

                <div class="dep-body">

                    <div class="dep-name">
                        ${escapeHtml(mod.name)}
                        <span class="tag tag-${dep.relation === 3 ? "req" : "opt"}">
                            ${RELATION_LABEL[dep.relation]}
                        </span>
                    </div>

                    <div class="dep-versions">
                        ${versionText}
                    </div>

                </div>

            </a>

            `;
        })
        .join("");

    container.innerHTML = `
        <div class="dependency-list">
            ${cards}
        </div>

        ${map.size > ids.length
            ? `<p class="version-more">
                   还有 ${map.size - ids.length} 个依赖没列出来。
               </p>`
            : ""}
    `;
}

/* ===========================
   详情页入口
=========================== */

async function loadModDetail() {

    const container =
        document.getElementById(
            "modDetail"
        );

    if (!container) return;

    const params =
        new URLSearchParams(
            location.search
        );

    /* CurseForge 的项目走另一套接口 */
    const cf =
        params.get("cf");

    if (cf) {

        loadCfDetail(cf);
        return;
    }

    const id =
        params.get("id");

    if (!id) {

        container.innerHTML =
            `
            <div class="empty">
                缺少项目ID
            </div>
            `;

        return;
    }

    container.innerHTML =
        `
        <div class="loading">
            <div class="spinner"></div>
            <p>加载中...</p>
        </div>
        `;

    try {

        const projectRes =
            await fetch(
                `${API_BASE}/project/${id}`
            );

        const project =
            await projectRes.json();

        const teamRes =
            await fetch(
                `${API_BASE}/project/${id}/members`
            );

        const team =
            await teamRes.json();

        renderProjectDetail(
            container,
            project,
            team
        );

        loadProjectVersions(id);

    } catch (err) {

        console.error(err);

        container.innerHTML =
            `
            <div class="empty">
                加载失败
            </div>
            `;
    }
}

/* ===========================
   渲染详情
=========================== */

function renderProjectDetail(
    container,
    project,
    team
) {

    const categories =
        (project.categories || [])
        .map(tag => {

            return `
                <span class="tag">
                    ${escapeHtml(tag)}
                </span>
            `;

        })
        .join("");

    const members =
        renderMembers(team);

    const gallery =
        renderGallery(project);

    container.innerHTML = `

    <div class="hero">

        <div class="hero-top">

            <img
                class="hero-icon"
                src="${escapeHtml(project.icon_url || "")}"
            >

            <div class="hero-info">

                <div class="hero-title">
                    ${escapeHtml(project.title)}
                </div>

                <div class="hero-desc">
                    ${escapeHtml(project.description || "")}
                </div>

                <div class="hero-meta">

                    <span class="meta-chip">
                        ⬇ ${formatNumber(
                            project.downloads
                        )}
                    </span>

                    <span class="meta-chip">
                        ❤ ${formatNumber(
                            project.followers
                        )}
                    </span>

                    <span class="meta-chip">
                        ${project.project_type}
                    </span>

                </div>

                <div
                    class="project-categories"
                    style="margin-top:15px"
                >
                    ${categories}
                </div>

            </div>

        </div>

    </div>

    ${members}

    ${gallery}

    <div
        id="versionSection"
        class="section"
    >
        <div class="section-title">
            文件下载
        </div>

        <div id="versionList">

            <div class="loading">
                正在获取版本...
            </div>

        </div>
    </div>

    <div
        id="dependencySection"
        class="section"
    >
        <div class="section-title">
            依赖
        </div>

        <div id="dependencyList">

            <div class="loading">
                正在获取依赖...
            </div>

        </div>
    </div>

    `;
}

/* ===========================
   作者信息
=========================== */

function renderMembers(
    members
) {

    if (
        !members ||
        !members.length
    ) {

        return "";
    }

    const html =
        members.map(member => {

            const user =
                member.user;

            return `
                <div class="author-card">

                    <img
                        class="author-avatar"
                        src="${user.avatar_url}"
                    >

                    <div>

                        <div
                            class="author-name"
                        >
                            ${user.username}
                        </div>

                        <div>
                            ${member.role}
                        </div>

                    </div>

                </div>
            `;

        }).join("");

    return `
        <div class="section">

            <div class="section-title">
                作者
            </div>

            ${html}

        </div>
    `;
}

/* ===========================
   截图画廊
=========================== */

function renderGallery(
    project
) {

    const gallery =
        project.gallery || [];

    if (!gallery.length) {

        return "";
    }

    const images =
        gallery.map(img => {

            return `
                <img
                    src="${img.url}"
                    onclick="
                        openImage(
                            '${img.url}'
                        )
                    "
                >
            `;

        }).join("");

    return `
        <div class="section">

            <div class="section-title">
                截图
            </div>

            <div class="gallery">
                ${images}
            </div>

        </div>
    `;
}

/* ===========================
   图片预览
=========================== */

function openImage(
    url
) {

    let lightbox =
        document.querySelector(
            ".lightbox"
        );

    if (!lightbox) {

        lightbox =
            document.createElement(
                "div"
            );

        lightbox.className =
            "lightbox";

        lightbox.innerHTML =
            `
            <img>
            `;

        lightbox.onclick =
            () => {

                lightbox.style.display =
                    "none";

            };

        document.body.appendChild(
            lightbox
        );
    }

    lightbox
        .querySelector("img")
        .src = url;

    lightbox.style.display =
        "flex";
}

/* ===========================
   版本列表
=========================== */

async function loadProjectVersions(
    projectId
) {

    const versionList =
        document.getElementById(
            "versionList"
        );

    const dependencyList =
        document.getElementById(
            "dependencyList"
        );

    try {

        const response =
            await fetch(
                `${API_BASE}/project/${projectId}/version`
            );

        const versions =
            await response.json();

        renderVersions(
            versionList,
            versions
        );

        renderDependencies(
            dependencyList,
            versions
        );

    } catch (err) {

        console.error(err);

        if (versionList) {

            versionList.innerHTML =
                `
                <div class="empty">
                    获取版本失败
                </div>
                `;
        }
    }
}

/* ===========================
   渲染版本
=========================== */

let detailVersions = [];

function renderVersions(
    container,
    versions
) {

    if (!container) return;

    if (
        !versions ||
        !versions.length
    ) {

        container.innerHTML =
            `
            <div class="empty">
                没有可下载文件
            </div>
            `;

        return;
    }

    detailVersions = versions;

    container.innerHTML =
        `
        <div class="version-filter">

            <label>
                <span>版本</span>

                <select id="vfVersion">
                    <option value="">全部</option>
                    ${versionOptions(versions)}
                </select>
            </label>

            <label>
                <span>加载器</span>

                <select id="vfLoader">
                    <option value="">全部</option>
                    ${loaderOptions(versions)}
                </select>
            </label>

            <span class="version-count" id="vfCount"></span>

        </div>

        <div id="versionItems"></div>
        `;

    const versionSel =
        container.querySelector("#vfVersion");

    const loaderSel =
        container.querySelector("#vfLoader");

    /* 默认就选中用户记住的版本，省得每次重选 */
    const pref = readPref();

    if (pref && versionSel) {

        const has =
            Array.from(versionSel.options)
                .some(o => o.value === pref.version);

        if (has) versionSel.value = pref.version;
    }

    if (pref && loaderSel && pref.loader) {

        const has =
            Array.from(loaderSel.options)
                .some(o => o.value === pref.loader);

        if (has) loaderSel.value = pref.loader;
    }

    const paint = () => {

        paintVersionItems(
            versionSel ? versionSel.value : "",
            loaderSel ? loaderSel.value : ""
        );
    };

    if (versionSel) {
        versionSel.addEventListener("change", paint);
    }

    if (loaderSel) {
        loaderSel.addEventListener("change", paint);
    }

    paint();
}

function versionOptions(versions) {

    const seen = new Set();

    versions.forEach(version => {

        (version.game_versions || []).forEach(v => {

            /* 25w31a 这类快照版本对玩家没用，跳过 */
            if (/^\d{2}w\d{2}[a-z]$/i.test(v)) return;

            seen.add(v);
        });
    });

    return Array.from(seen)
        .map(v => `<option>${escapeHtml(v)}</option>`)
        .join("");
}

function loaderOptions(versions) {

    const seen = new Set();

    versions.forEach(version => {

        (version.loaders || []).forEach(l => {
            seen.add(l);
        });
    });

    return Array.from(seen)
        .map(l => `<option>${escapeHtml(l)}</option>`)
        .join("");
}

function paintVersionItems(
    gameVersion,
    loader
) {

    const box =
        document.getElementById("versionItems");

    if (!box) return;

    let list = detailVersions;

    if (gameVersion) {

        list = list.filter(v =>
            (v.game_versions || []).includes(gameVersion)
        );
    }

    if (loader) {

        list = list.filter(v =>
            (v.loaders || []).includes(loader)
        );
    }

    const count =
        document.getElementById("vfCount");

    if (count) {

        count.textContent = list.length
            ? `${list.length} 个文件`
            : "";
    }

    if (!list.length) {

        box.innerHTML =
            `
            <div class="empty">
                这个版本下没有文件，换个版本或加载器看看
            </div>
            `;

        return;
    }

    const LIMIT = 30;

    const shown =
        list.slice(0, LIMIT);

    const html =
        shown.map(version => {

            const loaders =
                (version.loaders || [])
                    .map(name => {

                        return `
                        <span class="tag tag-loader">
                            ${escapeHtml(loaderName(name))}
                        </span>
                        `;

                    })
                    .join("");

            const allVersions =
                version.game_versions || [];

            const shownVersions =
                allVersions.slice(0, 3);

            const rest =
                allVersions.length - shownVersions.length;

            const gameVersions =
                shownVersions
                    .map(v => {

                        return `
                        <span class="tag">
                            ${escapeHtml(v)}
                        </span>
                        `;

                    })
                    .join("") +
                (rest > 0
                    ? `<span class="tag tag-more">+${rest}</span>`
                    : "");

            const file =
                version.files?.[0];

            const downloadUrl =
                file?.url || "#";

            return `

            <div class="version-card">

                <div class="version-info">

                    <div class="version-name">

                        ${escapeHtml(version.name || "")}

                    </div>

                    <div
                        class="version-meta"
                    >

                        ${loaders}

                        ${gameVersions}

                    </div>

                </div>

                <a
                    class="download-btn"
                    href="${escapeHtml(downloadUrl)}"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    下载
                </a>

            </div>

            `;

        })
        .join("");

    const more =
        list.length > LIMIT
            ? `<p class="version-more">
                  共 ${list.length} 个文件，这里只列最近 ${LIMIT} 个。
               </p>`
            : "";

    box.innerHTML =
        `
        <div class="version-list">
            ${html}
        </div>
        ${more}
        `;
}

/* ===========================
   依赖解析
=========================== */

async function renderDependencies(
    container,
    versions
) {

    if (!container) return;

    const dependencyIds =
        new Set();

    versions.forEach(version => {

        (
            version.dependencies
            || []
        )
        .forEach(dep => {

            if (
                dep.project_id
            ) {

                dependencyIds.add(
                    dep.project_id
                );
            }

        });

    });

    if (
        dependencyIds.size === 0
    ) {

        container.innerHTML =
            `
            <div class="empty">
                无依赖
            </div>
            `;

        return;
    }

    try {

        const ids =
            Array.from(
                dependencyIds
            );

        const projects =
            await Promise.all(

                ids.map(id =>

                    fetch(
                        `${API_BASE}/project/${id}`
                    )
                    .then(r => r.json())

                )

            );

        const html =
            projects.map(project => {

                return `

                <div
                    class="dependency-card"
                    onclick="location.href='mod.html?id=${project.id}'"
                >

                    <img
                        src="${
                            project.icon_url
                            || ''
                        }"
                    >

                    <div>

                        <div>

                            ${escapeHtml(project.title)}

                        </div>

                        <div
                            style="
                            color:var(--sub);
                            margin-top:4px;
                            "
                        >

                            ${
                                escapeHtml(project.description || "")
                                || ''
                            }

                        </div>

                    </div>

                </div>

                `;

            })
            .join("");

        container.innerHTML =
            `
            <div
                class="dependency-list"
            >
                ${html}
            </div>
            `;

    } catch (err) {

        console.error(err);

        container.innerHTML =
            `
            <div class="empty">
                获取依赖失败
            </div>
            `;
    }
}

/* ===========================
   自动搜索参数
=========================== */

(function(){

    const searchInput =
        document.getElementById(
            "searchInput"
        );

    if (!searchInput) return;

    const params =
        new URLSearchParams(
            location.search
        );

    const q =
        params.get("q");

    if (q) {

        searchInput.value =
            q;

        searchProjects();
    }

})();

/* ===========================
   首页快捷搜索
=========================== */

function quickSearch(
    keyword
) {

    location.href =
        `index.html?q=` +
        encodeURIComponent(
            keyword
        );
}

/* ===========================
   工具函数
=========================== */

function escapeHtml(
    text
) {

    return String(text)
        .replaceAll(
            "&",
            "&amp;"
        )
        .replaceAll(
            "<",
            "&lt;"
        )
        .replaceAll(
            ">",
            "&gt;"
        )
        .replaceAll(
            '"',
            "&quot;"
        );
}

/* ===========================
   搜索来源切换
=========================== */

function bindSources() {

    const buttons =
        document.querySelectorAll(".source");

    buttons.forEach(button => {

        button.addEventListener("click", () => {

            const next =
                button.dataset.source;

            if (!next || next === state.source) return;

            state.source = next;

            buttons.forEach(b => {

                const on = b === button;

                b.classList.toggle("is-on", on);
                b.setAttribute(
                    "aria-selected",
                    on ? "true" : "false"
                );
            });

            /* 基岩版只有 CurseForge 有，切走时收起这一行并回到 Java */
            const editions =
                document.getElementById("editions");

            if (editions) {

                editions.hidden =
                    next !== "curseforge";
            }

            if (next !== "curseforge") {
                setEdition("java");
            }

            const input =
                document.getElementById("searchInput");

            if (input && input.value.trim()) {

                searchProjects();
            }
        });
    });
}

/* ===========================
   页面初始化
=========================== */

document.addEventListener(
    "DOMContentLoaded",
    () => {

        const detail =
            document.getElementById(
                "modDetail"
            );

        if (detail) {

            loadModDetail();
            return;
        }

        bindSources();
        bindEditions();
        bindDefaultHint();
        loadGameVersions();

        const q =
            new URLSearchParams(
                location.search
            ).get("q");

        const input =
            document.getElementById(
                "searchInput"
            );

        if (q && input) {

            input.value = q;
            searchProjects();
        }

    }
);
