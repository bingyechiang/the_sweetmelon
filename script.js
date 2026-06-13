// =====================
// 深浅色主题
// =====================

const themeBtn =
document.getElementById(
    "theme-toggle"
);

const savedTheme =
localStorage.getItem("theme");

if(savedTheme === "light"){

    document.body.classList.add(
        "light"
    );

    if(themeBtn){
        themeBtn.innerHTML = "☀️";
    }
}

if(themeBtn){

    themeBtn.addEventListener(
        "click",
        () => {

            document.body.classList.toggle(
                "light"
            );

            const isLight =
            document.body.classList.contains(
                "light"
            );

            localStorage.setItem(
                "theme",
                isLight
                    ? "light"
                    : "dark"
            );

            themeBtn.innerHTML =
                isLight
                ? "☀️"
                : "🌙";
        }
    );
}

// =====================
// 导航栏动态毛玻璃
// =====================

const nav =
document.querySelector(".nav");

window.addEventListener(
    "scroll",
    () => {

        if(window.scrollY > 50){

            nav.style.background =
            "rgba(10,10,20,.85)";

            nav.style.backdropFilter =
            "blur(28px)";
        }
        else{

            nav.style.background =
            "rgba(10,10,20,.4)";
        }
    }
);

// =====================
// 页面滚动动画
// =====================

const observer =
new IntersectionObserver(

(entries)=>{

    entries.forEach(entry=>{

        if(entry.isIntersecting){

            entry.target.classList.add(
                "show"
            );
        }

    });

},
{
    threshold:0.15
});

document
.querySelectorAll(
".card,.panel,.entry,.stats div"
)
.forEach(el=>{

    observer.observe(el);

});

// =====================
// 数字滚动动画
// =====================

function animateNumber(
element,
target
){

    let current = 0;

    const speed =
    target / 60;

    const timer =
    setInterval(()=>{

        current += speed;

        if(current >= target){

            current = target;

            clearInterval(timer);
        }

        element.textContent =
        Math.floor(current);

    },16);
}

document
.querySelectorAll(
".stats h2"
)
.forEach(stat=>{

    const value =
    parseInt(
        stat.textContent
    );

    if(
        !isNaN(value)
    ){

        animateNumber(
            stat,
            value
        );
    }

});

// =====================
// 鼠标光晕
// =====================

const glow =
document.createElement("div");

glow.id = "cursor-glow";

document.body.appendChild(
    glow
);

window.addEventListener(
    "mousemove",
    e => {

        glow.style.left =
        e.clientX + "px";

        glow.style.top =
        e.clientY + "px";
    }
);

// =====================
// 页面加载动画
// =====================

window.addEventListener(
    "load",
    ()=>{

        document.body.classList.add(
            "loaded"
        );
    }
);

// =====================
// 平滑滚动
// =====================

document
.querySelectorAll(
'a[href^="#"]'
)
.forEach(link=>{

    link.addEventListener(
        "click",
        e=>{

            e.preventDefault();

            const target =
            document.querySelector(
                link.getAttribute(
                    "href"
                )
            );

            if(target){

                target.scrollIntoView({
                    behavior:"smooth"
                });
            }

        }
    );

});
