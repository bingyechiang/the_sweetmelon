// =========================
// Reveal Animation
// =========================

const reveals = document.querySelectorAll(".reveal");

const observer = new IntersectionObserver(

    (entries) => {

        entries.forEach((entry) => {

            if (entry.isIntersecting) {

                entry.target.classList.add("show");

            }

        });

    },

    {
        threshold: 0.15
    }

);

reveals.forEach((item) => {

    observer.observe(item);

});

// =========================
// Video Card Stagger
// =========================

const cards = document.querySelectorAll(".video-card");

cards.forEach((card, index) => {

    card.style.opacity = "0";

    card.style.transform =
        "translateY(30px)";

    card.style.transition =
        "all .6s ease";

    card.style.transitionDelay =
        `${index * 0.08}s`;

});

const cardObserver = new IntersectionObserver(

    (entries) => {

        entries.forEach((entry) => {

            if (entry.isIntersecting) {

                entry.target.style.opacity = "1";

                entry.target.style.transform =
                    "translateY(0)";

            }

        });

    },

    {
        threshold: 0.1
    }

);

cards.forEach((card) => {

    cardObserver.observe(card);

});

// =========================
// Navbar Shadow On Scroll
// =========================

const navbar =
    document.querySelector(".navbar");

window.addEventListener(

    "scroll",

    () => {

        if (window.scrollY > 20) {

            navbar.style.boxShadow =
                "0 10px 30px rgba(0,0,0,.06)";

        } else {

            navbar.style.boxShadow =
                "none";

        }

    }

);

// =========================
// Smooth Anchor
// =========================

document.querySelectorAll('a[href^="#"]')
.forEach(anchor => {

    anchor.addEventListener(

        "click",

        function(e){

            e.preventDefault();

            const target =
                document.querySelector(
                    this.getAttribute("href")
                );

            if(target){

                target.scrollIntoView({

                    behavior:"smooth"

                });

            }

        }

    );

});

// =========================
// Hero Fade
// =========================

window.addEventListener(

    "load",

    () => {

        document
            .querySelector(".hero")
            .classList.add("show");

    }

);

// =========================
// Console
// =========================

console.log(
    "%cContainer Website Loaded",
    "font-size:16px;color:#2563eb;font-weight:bold;"
);
