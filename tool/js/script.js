// script.js
// =========================
// 导航栏滚动阴影
// =========================
const navbar = document.querySelector(".navbar");

if (navbar) {
    window.addEventListener("scroll", function() {
        if (window.scrollY > 20) {
            navbar.style.boxShadow = "0 10px 30px rgba(0,0,0,.06)";
        } else {
            navbar.style.boxShadow = "none";
        }
    });
}
