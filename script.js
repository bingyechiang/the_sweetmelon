/* =====================================
   容器主页脚本 v1
===================================== */

document.addEventListener("DOMContentLoaded", () => {

    initNavbar();

    initScrollReveal();

    initImageFade();

    initSmoothAnchor();

    initStats();

    initParallax();

});

/* =====================================
   导航栏滚动效果
===================================== */

function initNavbar() {

    const navbar = document.querySelector(".navbar");

    if (!navbar) return;

    window.addEventListener("scroll", () => {

        if (window.scrollY > 50) {

            navbar.style.background =
                "rgba(255,255,255,.90)";

            navbar.style.boxShadow =
                "0 8px 24px rgba(0,0,0,.08)";

        } else {

            navbar.style.background =
                "rgba(255,255,255,.72)";

            navbar.style.boxShadow =
                "none";

        }

    });

}

/* =====================================
   元素滚动出现动画
===================================== */

function initScrollReveal() {

    const targets = document.querySelectorAll(

        ".featured-video," +
        ".tool-card," +
        ".timeline-item," +
        "footer"

    );

    const observer = new IntersectionObserver(

        entries => {

            entries.forEach(entry => {

                if (entry.isIntersecting) {

                    entry.target.classList.add("show");

                }

            });

        },

        {
            threshold: 0.1
        }

    );

    targets.forEach(el => {

        el.classList.add("hidden");

        observer.observe(el);

    });

}

/* =====================================
   图片淡入
===================================== */

function initImageFade() {

    document
        .querySelectorAll("img")
        .forEach(img => {

            if (img.complete) {

                img.style.opacity = "1";

                return;

            }

            img.style.opacity = "0";

            img.onload = () => {

                img.animate(

                    [
                        {
                            opacity: 0
                        },

                        {
                            opacity: 1
                        }
                    ],

                    {
                        duration: 700,
                        fill: "forwards"
                    }

                );

            };

        });

}

/* =====================================
   平滑滚动
===================================== */

function initSmoothAnchor() {

    document
        .querySelectorAll('a[href^="#"]')
        .forEach(link => {

            link.addEventListener(

                "click",

                function (e) {

                    const target =
                        document.querySelector(
                            this.getAttribute("href")
                        );

                    if (!target) return;

                    e.preventDefault();

                    target.scrollIntoView({

                        behavior: "smooth"

                    });

                }

            );

        });

}

/* =====================================
   数字动画（预留）
===================================== */

function animateNumber(element, target) {

    let current = 0;

    const duration = 1200;

    const increment =
        target / (duration / 16);

    const timer = setInterval(() => {

        current += increment;

        if (current >= target) {

            current = target;

            clearInterval(timer);

        }

        element.textContent =
            Math.floor(current);

    }, 16);

}

function initStats() {

    document
        .querySelectorAll("[data-count]")
        .forEach(el => {

            const value =
                Number(
                    el.dataset.count
                );

            animateNumber(
                el,
                value
            );

        });

}

/* =====================================
   Hero轻微视差
===================================== */

function initParallax() {

    const hero =
        document.querySelector(".hero");

    if (!hero) return;

    window.addEventListener(

        "mousemove",

        e => {

            const x =
                (e.clientX / window.innerWidth - 0.5);

            const y =
                (e.clientY / window.innerHeight - 0.5);

            hero.style.transform =

                `translate(
                    ${x * 8}px,
                    ${y * 8}px
                )`;

        }

    );

}

/* =====================================
   控制台彩蛋
===================================== */

console.log(`

██╗  ██╗
██║  ██║
███████║
╚════██║
     ██║
     ╚═╝

容器

JungChi_RongQi
container

Minecraft 玩家 · 内容创作者

tgc.qzz.io

`);
