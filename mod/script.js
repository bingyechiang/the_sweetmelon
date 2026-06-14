const API = "/api/ai";

let lastData = null;

/* =========================
   初始化
========================= */

document.addEventListener("DOMContentLoaded", () => {

    const input =
        document.getElementById("searchInput");

    input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") runAI();
    });

    restoreSession();

});

/* =========================
   AI入口
========================= */

async function runAI() {

    const input =
        document.getElementById("searchInput");

    const prompt =
        input.value.trim();

    if (!prompt) return;

    showLoading();

    try {

        const res =
            await fetch(API, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ prompt })
            });

        const data =
            await res.json();

        lastData = data;

        render(data);

        saveSession(prompt, data);

    } catch (e) {

        showError();

    }

}

/* =========================
   渲染AI卡片
========================= */

function render(data) {

    const box =
        document.getElementById("results");

    box.innerHTML = "";

    if (!data?.results?.length) {

        box.innerHTML = emptyUI();

        return;

    }

    data.results.forEach((item, i) => {

        const el =
            document.createElement("div");

        el.className = "ai-card";

        el.style.animationDelay =
            (i * 0.05) + "s";

        el.innerHTML = `
            <div class="ai-title">${item.title}</div>
            <div class="ai-desc">${item.description || ""}</div>
            <div class="ai-reason">💡 ${item.reason || ""}</div>

            <div class="ai-actions">

                <button onclick="downloadMod('${item.download_url}')">
                    一键下载
                </button>

                <button onclick="openDetail('${item.modrinth_id}')">
                    详情
                </button>

            </div>
        `;

        box.appendChild(el);

    });

}

/* =========================
   下载（关键：不跳页）
========================= */

function downloadMod(url) {

    if (!url) return;

    // 不跳页面，直接下载
    const a =
        document.createElement("a");

    a.href = url;

    a.target = "_blank";

    a.rel = "noopener";

    document.body.appendChild(a);

    a.click();

    a.remove();

}

/* =========================
   详情页（带状态保存）
========================= */

function openDetail(id) {

    sessionStorage.setItem(
        "ai_state",
        JSON.stringify({
            prompt:
                document.getElementById("searchInput").value,
            data: lastData
        })
    );

    location.href =
        `/modtest/mod.html?id=${id}`;

}

/* =========================
   UI状态
========================= */

function showLoading() {

    document.getElementById("results").innerHTML = `
        <div class="loading">
            <div class="spinner"></div>
            <p>AI正在分析模组需求...</p>
        </div>
    `;

}

function showError() {

    document.getElementById("results").innerHTML = `
        <div class="empty">
            <div class="empty-title">AI请求失败</div>
        </div>
    `;

}

/* =========================
   空结果
========================= */

function emptyUI() {

    return `
        <div class="empty">
            <div class="empty-title">没有推荐结果</div>
        </div>
    `;

}

/* =========================
   session恢复（防iOS丢失）
========================= */

function saveSession(prompt, data) {

    sessionStorage.setItem("ai_cache", JSON.stringify({
        prompt,
        data,
        time: Date.now()
    }));

}

function restoreSession() {

    const cache =
        sessionStorage.getItem("ai_cache");

    if (!cache) return;

    try {

        const data =
            JSON.parse(cache);

        if (data?.data) {

            document.getElementById("searchInput").value =
                data.prompt;

            lastData = data.data;

            render(data.data);

        }

    } catch (e) {}

}
