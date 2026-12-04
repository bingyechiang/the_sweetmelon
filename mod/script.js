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

        if (!response.ok) {
            throw new Error(
                "HTTP " + response.status
            );
        }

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

    const LIMIT = 20;

    const shown =
        versions.slice(0, LIMIT);

    const html =
        shown.map(version => {

            const loaders =
                (
                    version.loaders || []
                )
                .map(loader => {

                    return `
                    <span class="tag">
                        ${loader}
                    </span>
                    `;

                })
                .join("");

            const gameVersions =
                (
                    version.game_versions
                    || []
                )
                .map(v => {

                    return `
                    <span class="tag">
                        ${v}
                    </span>
                    `;

                })
                .join("");

            const file =
                version.files?.[0];

            const downloadUrl =
                file?.url || "#";

            return `

            <div class="version-card">

                <div class="version-info">

                    <div class="version-name">

                        ${version.name}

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
                    href="${downloadUrl}"
                    target="_blank"
                >
                    下载
                </a>

            </div>

            `;

        })
        .join("");

    const more =
        versions.length > LIMIT
            ? `<p class="version-more">
                 共 ${versions.length} 个版本，这里只列最近 ${LIMIT} 个。
               </p>`
            : "";

    container.innerHTML =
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
