const API = "/api/ai";

let last = null;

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

    const res =
        await fetch(API, {
            method:"POST",
            headers:{
                "Content-Type":"application/json"
            },
            body:JSON.stringify({ prompt })
        });

    const data =
        await res.json();

    last = data;

    render(data);
}

/* =========================
   渲染卡片
========================= */

function render(data){

    const box =
        document.getElementById("results");

    box.innerHTML = "";

    if(!data.results?.length && !data.modpack){

        box.innerHTML = "没有结果";
        return;
    }

    /* ====== 整合包优先 ====== */
    if(data.modpack){

        const mp = data.modpack;

        const div =
            document.createElement("div");

        div.className="card";

        div.innerHTML = `
            <div class="title">📦 ${mp.name}</div>
            <div class="desc">${mp.description || ""}</div>

            <div class="reason">AI整合包推荐</div>

            <div class="actions">
                <button class="download"
                    onclick="downloadPack()">
                    一键下载整合包
                </button>
            </div>
        `;

        box.appendChild(div);
        return;
    }

    /* ====== 普通模组 ====== */
    data.results.forEach(item=>{

        const div =
            document.createElement("div");

        div.className="card";

        div.innerHTML=`
            <div class="title">${item.title}</div>
            <div class="desc">${item.description||""}</div>
            <div class="reason">💡 ${item.reason||""}</div>

            <div class="actions">
                <button class="download"
                    onclick="download(item.download_url)">
                    下载
                </button>

                <button class="detail"
                    onclick="alert('V4暂不跳详情')">
                    更多
                </button>
            </div>
        `;

        box.appendChild(div);
    });
}

/* =========================
   下载
========================= */

function download(url){

    if(!url) return;

    window.location.href = url;
}

/* =========================
   整合包下载（占位）
========================= */

function downloadPack(){

    alert("V4：整合包下载接口待接入CDN");
}

/* =========================
   loading
========================= */

function showLoading(){

    document.getElementById("results").innerHTML=
        "<div class='card'>AI思考中...</div>";
}
