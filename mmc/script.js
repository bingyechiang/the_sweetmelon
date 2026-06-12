const API_BASE =
    "https://api.modrinth.com/v2";

const resultsEl =
    document.getElementById("results");

const countEl =
    document.getElementById("resultCount");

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

        const data =
            await response.json();

        renderResults(data);

    } catch (err) {

        console.error(err);

        renderEmpty(
            "搜索失败"
        );
    }
}

/* ===========================
   加载动画
=========================== */

function renderLoading() {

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
