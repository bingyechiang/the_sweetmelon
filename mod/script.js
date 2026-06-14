/* =========================
   基础配置
========================= */

const MODRINTH_API =
    "https://api.modrinth.com/v2/search";

const AI_API =
    "/api/ai"; // 你后端（Vercel/Worker）

let query = "";
let offset = 0;
let loading = false;
let hasMore = true;
let lastHits = [];

/* =========================
   搜索入口
========================= */

async function search(reset = true){

    const input =
        document.getElementById("searchInput");

    const q = input.value.trim();

    if(!q) return;

    query = q;

    if(reset){

        offset = 0;
        hasMore = true;

        document.getElementById("results").innerHTML = "";
        document.getElementById("aiPanel").innerHTML = "";
        document.getElementById("versionPills").innerHTML = "";

    }

    await loadData();

}

/* =========================
   数据加载
========================= */

async function loadData(){

    if(loading || !hasMore) return;

    loading = true;

    const res =
        await fetch(
            `${MODRINTH_API}?query=${query}&limit=20&offset=${offset}`
        );

    const data =
        await res.json();

    lastHits = data.hits;

    renderResults(data.hits);

    handleAI(query, data.hits);

    buildVersionPills(data.hits);

    offset += 20;

    hasMore = data.hits.length > 0;

    loading = false;

}

/* =========================
   AI触发逻辑（核心）
========================= */

function isModpack(q){

    return (
        q.includes("整合包") ||
        q.includes("modpack") ||
        q.includes("整合") ||
        q.includes("生存包")
    );

}

async function handleAI(q, hits){

    const panel =
        document.getElementById("aiPanel");

    if(!isModpack(q)){

        panel.innerHTML = "";
        return;

    }

    try{

        const res =
            await fetch(AI_API,{

                method:"POST",

                headers:{
                    "Content-Type":"application/json"
                },

                body: JSON.stringify({
                    query:q,
                    context:hits.slice(0,5)
                })

            });

        const ai =
            await res.json();

        renderAI(ai);

    }catch(e){

        console.log("AI失败", e);

        panel.innerHTML = "";

    }

}

/* =========================
   AI渲染（真实结构）
========================= */

function renderAI(ai){

    const panel =
        document.getElementById("aiPanel");

    if(!ai || !ai.recommend || !ai.recommend.length){

        panel.innerHTML = "";
        return;

    }

    panel.innerHTML =
        ai.recommend.map(item=>`

        <div class="ai-box">

            <div class="ai-title">
                🤖 ${item.name}
            </div>

            <div class="ai-reason">
                ${item.reason}
            </div>

            <a class="ai-more"
               href="/aimod?pack=${encodeURIComponent(item.name)}"
               target="_blank">

               更多详情 →

            </a>

        </div>

    `).join("");

}

/* =========================
   搜索结果渲染
========================= */

function renderResults(list){

    const box =
        document.getElementById("results");

    list.forEach(p=>{

        const div =
            document.createElement("div");

        div.className = "card";

        div.innerHTML = `
            <b>${p.title}</b>
            <div style="font-size:12px;color:#666;">
                ${p.description || ""}
            </div>
        `;

        div.onclick = () => {

            location.href =
                `/mod/mod.html?id=${p.project_id}`;

        };

        box.appendChild(div);

    });

}

/* =========================
   MR风格版本筛选（真实）
========================= */

function buildVersionPills(hits){

    const box =
        document.getElementById("versionPills");

    if(!hits || !hits.length) return;

    const versions =
        new Set();

    hits.forEach(h=>{

        (h.versions || []).forEach(v=>{
            versions.add(v);
        });

    });

    box.innerHTML =
        [...versions].slice(0,10).map(v=>`

        <div class="version-pill"
             onclick="filterVersion('${v}', event)">
            ${v}
        </div>

    `).join("");

}

function filterVersion(v, e){

    document.querySelectorAll(".version-pill")
        .forEach(el=>el.classList.remove("active"));

    e.target.classList.add("active");

    console.log("filter version:", v);

    // 这里后续可以接过滤逻辑（V4再做）
}

/* =========================
   无限滚动
========================= */

window.addEventListener("scroll",()=>{

    if(
        window.innerHeight + window.scrollY
        >= document.body.offsetHeight - 200
    ){
        loadData();
    }

});
