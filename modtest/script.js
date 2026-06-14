/* =========================
   MMC V2 SCRIPT
========================= */

const API_BASE =
    "https://api.modrinth.com/v2/search";

let currentQuery = "";
let offset = 0;
let limit = 20;
let loading = false;
let hasMore = true;

/* =========================
   初始化
========================= */

document.addEventListener("DOMContentLoaded", () => {

    initInfiniteScroll();

    loadHistory();

});

/* =========================
   搜索入口
========================= */

async function searchProjects(reset = true) {

    const input =
        document.getElementById("searchInput");

    const query =
        input.value.trim();

    if (!query) return;

    currentQuery = query;

    if (reset) {

        offset = 0;

        hasMore = true;

        document.getElementById("results").innerHTML = "";

    }

    addHistory(query);

    await loadProjects();

}

/* =========================
   加载数据
========================= */

async function loadProjects() {

    if (loading || !hasMore) return;

    loading = true;

    showLoading();

    const type =
        document.getElementById("projectType").value;

    const loader =
        document.getElementById("loader").value;

    const version =
        document.getElementById("mcVersion").value;

    const sort =
        document.getElementById("sortBy").value;

    const params = new URLSearchParams({

        query: currentQuery,

        offset,

        limit,

        index: sort

    });

    try {

        const res =
            await fetch(`${API_BASE}?${params}`);

        const data =
            await res.json();

        renderResults(data);

        offset += limit;

        hasMore =
            data.hits.length === limit;

    } catch (e) {

        console.error(e);

        showError();

    }

    loading = false;

    hideLoading();

}

/* =========================
   渲染结果
========================= */

function renderResults(data) {

    const container =
        document.getElementById("results");

    data.hits.forEach(project => {

        const card =
            createCard(project);

        container.appendChild(card);

    });

}

/* =========================
   卡片
========================= */

function createCard(project) {

    const tpl =
        document.getElementById(
            "projectCardTemplate"
        );

    const node =
        tpl.content.cloneNode(true);

    const card =
        node.querySelector(".project-card");

    card.onclick = () => {

        location.href =
            `/modtest/mod.html?id=${project.project_id}`;

    };

    node.querySelector(".project-title")
        .textContent = project.title;

    node.querySelector(".project-desc")
        .textContent = project.description || "";

    node.querySelector(".project-icon")
        .src = project.icon_url;

    node.querySelector(".downloads")
        .textContent =
        formatNumber(project.downloads);

    node.querySelector(".updated")
        .textContent =
        formatTime(project.date_modified);

    return card;

}

/* =========================
   无限滚动
========================= */

function initInfiniteScroll() {

    const trigger =
        document.getElementById("loadMoreTrigger");

    const observer =
        new IntersectionObserver(entries => {

            if (entries[0].isIntersecting) {

                loadProjects(false);

            }

        });

    observer.observe(trigger);

}

/* =========================
   loading
========================= */

function showLoading() {

    const container =
        document.getElementById("results");

    const div =
        document.createElement("div");

    div.className = "loading";

    div.id = "loading";

    div.innerHTML = `
        <div class="spinner"></div>
        <p>加载中...</p>
    `;

    container.appendChild(div);

}

function hideLoading() {

    const el =
        document.getElementById("loading");

    if (el) el.remove();

}

/* =========================
   数字格式化
========================= */

function formatNumber(num) {

    if (!num) return "0";

    if (num > 1e6)
        return (num / 1e6).toFixed(1) + "M";

    if (num > 1e3)
        return (num / 1e3).toFixed(1) + "K";

    return num;

}

/* =========================
   时间
========================= */

function formatTime(dateStr) {

    if (!dateStr) return "";

    const d =
        new Date(dateStr);

    return d.toLocaleDateString();

}

/* =========================
   错误
========================= */

function showError() {

    const container =
        document.getElementById("results");

    container.innerHTML = `
        <div class="empty">
            <div class="empty-title">
                加载失败
            </div>
        </div>
    `;

}

/* =========================
   回到顶部
========================= */

function scrollToTop() {

    window.scrollTo({

        top: 0,

        behavior: "smooth"

    });

}

/* =========================
   搜索历史
========================= */

function addHistory(q) {

    let list =
        JSON.parse(
            localStorage.getItem("mmc_history") || "[]"
        );

    list.unshift(q);

    list = [...new Set(list)];

    list = list.slice(0, 10);

    localStorage.setItem(
        "mmc_history",
        JSON.stringify(list)
    );

}

function loadHistory() {

    const panel =
        document.getElementById("historyPanel");

    const list =
        JSON.parse(
            localStorage.getItem("mmc_history") || "[]"
        );

    panel.innerHTML = "";

    list.forEach(q => {

        const div =
            document.createElement("div");

        div.className = "history-item";

        div.textContent = q;

        div.onclick = () => {

            document.getElementById("searchInput").value = q;

            searchProjects();

        };

        panel.appendChild(div);

    });

}

/* =========================
   收藏夹（简单版）
========================= */

function getFavorites() {

    return JSON.parse(
        localStorage.getItem("mmc_favorites") || "[]"
    );

}

function saveFavorites(list) {

    localStorage.setItem(
        "mmc_favorites",
        JSON.stringify(list)
    );

}

function toggleFavorite(id) {

    let list = getFavorites();

    if (list.includes(id)) {

        list = list.filter(x => x !== id);

    } else {

        list.push(id);

    }

    saveFavorites(list);

}

/* =========================
   无结果页面（备用）
========================= */

function showEmpty() {

    const container =
        document.getElementById("results");

    container.innerHTML = `
        <div class="empty">

            <div class="empty-title">
                没有找到结果
            </div>

            <div class="empty-links">

                <a class="empty-link"
                   href="/download">
                    本站资源下载
                </a>

                <a class="empty-link"
                   href="https://www.mcmod.cn">
                    MC百科
                </a>

                <a class="empty-link"
                   href="https://www.curseforge.com/minecraft/search">
                    CurseForge
                </a>

                <a class="empty-link"
                   href="https://modrinth.com/mods">
                    Modrinth
                </a>

            </div>

        </div>
    `;
}

/* =========================
   模组详情页
========================= */

const MOD_BASE =
    "https://api.modrinth.com/v2/project";

document.addEventListener("DOMContentLoaded", () => {

    const container =
        document.getElementById("modDetail");

    if (!container) return;

    const id =
        new URLSearchParams(
            location.search
        ).get("id");

    if (!id) return;

    loadModDetail(id);

});

/* =========================
   加载详情
========================= */

async function loadModDetail(id) {

    const container =
        document.getElementById("modDetail");

    try {

        const res =
            await fetch(`${MOD_BASE}/${id}`);

        const data =
            await res.json();

        renderMod(data);

        loadVersions(id);

        loadDependencies(id);

        loadRelated(id);

    } catch (e) {

        console.error(e);

        container.innerHTML = `
            <div class="empty">
                <div class="empty-title">
                    加载失败
                </div>
            </div>
        `;

    }

}

/* =========================
   渲染主体
========================= */

function renderMod(data) {

    const container =
        document.getElementById("modDetail");

    container.innerHTML = "";

    const el =
        document.createElement("div");

    el.className = "hero-card";

    el.innerHTML = `

        <div class="hero-top">

            <img class="hero-icon"
                 src="${data.icon_url}">

            <div class="hero-info">

                <div class="hero-title">
                    ${data.title}
                </div>

                <div class="hero-desc">
                    ${data.description || ""}
                </div>

                <div class="hero-meta">

                    <div class="meta-chip">
                        ${data.project_type}
                    </div>

                    <div class="meta-chip">
                        ${data.downloads} 下载
                    </div>

                    <div class="meta-chip">
                        ${data.followers} 关注
                    </div>

                </div>

                <button class="favorite-btn"
                        onclick="toggleFavorite('${data.id}')">

                    ❤️ 收藏

                </button>

            </div>

        </div>

    `;

    container.appendChild(el);

    renderGallery(data.gallery);

}

/* =========================
   图片画廊
========================= */

function renderGallery(images) {

    if (!images || !images.length) return;

    const container =
        document.getElementById("modDetail");

    const wrap =
        document.createElement("div");

    wrap.className = "detail-section";

    wrap.innerHTML = `
        <div class="detail-title">
            图片展示
        </div>
        <div class="gallery">
            ${images.map(img =>
                `<img src="${img.url}"
                      onclick="openLightbox('${img.url}')">`
            ).join("")}
        </div>
    `;

    container.appendChild(wrap);

}

/* =========================
   版本列表
========================= */

async function loadVersions(id) {

    try {

        const res =
            await fetch(
                `https://api.modrinth.com/v2/project/${id}/version`
            );

        const data =
            await res.json();

        const container =
            document.getElementById("modDetail");

        const wrap =
            document.createElement("div");

        wrap.className = "detail-section";

        wrap.innerHTML = `
            <div class="detail-title">
                下载版本
            </div>

            ${data.slice(0, 8).map(v => `
                <div class="version-card">

                    <div>
                        <div>
                            ${v.name}
                        </div>

                        <div style="color:#666;font-size:12px;">
                            ${v.game_versions?.join(", ") || ""}
                        </div>
                    </div>

                    <a class="download-btn"
                       href="${v.files[0].url}"
                       target="_blank">
                        下载
                    </a>

                </div>
            `).join("")}
        `;

        container.appendChild(wrap);

    } catch (e) {

        console.error(e);

    }

}

/* =========================
   依赖
========================= */

async function loadDependencies(id) {

    try {

        const res =
            await fetch(
                `https://api.modrinth.com/v2/project/${id}/dependencies`
            );

        const data =
            await res.json();

        if (!data.length) return;

        const container =
            document.getElementById("modDetail");

        const wrap =
            document.createElement("div");

        wrap.className = "detail-section";

        wrap.innerHTML = `
            <div class="detail-title">
                依赖
            </div>

            ${data.map(d => `
                <div class="dependency-card">

                    <img src="${d.icon_url || ''}">

                    <div>
                        ${d.name || d.project_id}
                    </div>

                </div>
            `).join("")}
        `;

        container.appendChild(wrap);

    } catch (e) {

        console.error(e);

    }

}

/* =========================
   相关推荐（简单搜索替代）
========================= */

async function loadRelated(id) {

    try {

        const res =
            await fetch(
                `${API_BASE}?query=${id}&limit=6`
            );

        const data =
            await res.json();

        const container =
            document.getElementById("modDetail");

        const wrap =
            document.createElement("div");

        wrap.className = "detail-section";

        wrap.innerHTML = `
            <div class="detail-title">
                相关推荐
            </div>

            <div class="related-grid">

                ${data.hits.map(p => `
                    <div class="related-card"
                         onclick="location.href='/modtest/mod.html?id=${p.project_id}'">

                        <b>${p.title}</b>

                        <div style="color:#666;font-size:12px;">
                            ${p.description || ""}
                        </div>

                    </div>
                `).join("")}

            </div>
        `;

        container.appendChild(wrap);

    } catch (e) {

        console.error(e);

    }

}

/* =========================
   灯箱
========================= */

function openLightbox(url) {

    let box =
        document.getElementById("lightbox");

    if (!box) {

        box = document.createElement("div");

        box.id = "lightbox";

        box.className = "lightbox";

        box.onclick = () => {

            box.style.display = "none";

        };

        document.body.appendChild(box);

    }

    box.innerHTML = `<img src="${url}">`;

    box.style.display = "flex";

}
