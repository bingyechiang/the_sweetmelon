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
                    ${tag}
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
                src="${project.icon_url || ""}"
            >

            <div class="hero-info">

                <div class="hero-title">
                    ${project.title}
                </div>

                <div class="hero-desc">
                    ${project.description || ""}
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
