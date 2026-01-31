// js/main.js
// ==================== 预留链接配置 ====================
const linkConfig = {
    logoLink: "#",
    footerLogoLink: "#",
    videoLibraryLink: "#",
    membersLink: "#",
    scheduleLink: "#",
    watchLatestVideoBtn: "#",
    missionCard: "#",
    achievementsCard: "#",
    joinUsCard: "#",
    announcement1: "#",
    announcement2: "#",
    announcement3: "#",
    announcement4: "#"
};

// ==================== 链接设置函数 ====================
function setupLinks() {
    document.getElementById('logoLink').href = linkConfig.logoLink;
    document.getElementById('footerLogoLink').onclick = function() {
        window.location.href = linkConfig.footerLogoLink;
    };
    
    document.getElementById('videoLibraryLink').href = linkConfig.videoLibraryLink;
    document.getElementById('membersLink').href = linkConfig.membersLink;
    document.getElementById('scheduleLink').href = linkConfig.scheduleLink;
    
    document.getElementById('watchLatestVideoBtn').href = linkConfig.watchLatestVideoBtn;
    
    document.getElementById('missionCard').onclick = function() {
        window.location.href = linkConfig.missionCard;
    };
    document.getElementById('achievementsCard').onclick = function() {
        window.location.href = linkConfig.achievementsCard;
    };
    document.getElementById('joinUsCard').onclick = function() {
        window.location.href = linkConfig.joinUsCard;
    };
    
    document.getElementById('announcement1').onclick = function() {
        window.location.href = linkConfig.announcement1;
    };
    document.getElementById('announcement2').onclick = function() {
        window.location.href = linkConfig.announcement2;
    };
    document.getElementById('announcement3').onclick = function() {
        window.location.href = linkConfig.announcement3;
    };
    document.getElementById('announcement4').onclick = function() {
        window.location.href = linkConfig.announcement4;
    };
}

// Logo图片错误处理
function handleLogoError(img) {
    console.log('Logo图片加载失败，使用备用样式');
    img.style.display = 'none';
    const logoDiv = img.parentElement;
    logoDiv.style.background = 'linear-gradient(135deg, #1a6aa9, #3bb3e4)';
    logoDiv.style.display = 'flex';
    logoDiv.style.alignItems = 'center';
    logoDiv.style.justifyContent = 'center';
    logoDiv.style.color = 'white';
    logoDiv.style.fontWeight = 'bold';
    logoDiv.style.fontSize = '18px';
    logoDiv.textContent = '北境';
}

// 移动端菜单切换
const hamburger = document.getElementById('hamburger');
const navLinks = document.querySelector('.nav-links');

hamburger.addEventListener('click', () => {
    navLinks.classList.toggle('active');
    
    const icon = hamburger.querySelector('i');
    if (navLinks.classList.contains('active')) {
        icon.classList.remove('fa-bars');
        icon.classList.add('fa-times');
    } else {
        icon.classList.remove('fa-times');
        icon.classList.add('fa-bars');
    }
});

// 页面加载完成后的初始化
document.addEventListener('DOMContentLoaded', function() {
    setupLinks();
    
    // 动画效果
    const fadeElements = document.querySelectorAll('.fade-in');
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, { threshold: 0.1 });
    
    fadeElements.forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(30px)';
        el.style.transition = 'opacity 0.8s ease, transform 0.8s ease';
        observer.observe(el);
    });
    
    // 导航链接点击效果
    document.querySelectorAll('.nav-links a').forEach(link => {
        link.addEventListener('click', function(e) {
            if (this.getAttribute('href') === '/join/') {
                return;
            }
            
            document.querySelectorAll('.nav-links a').forEach(item => {
                item.classList.remove('active');
            });
            
            this.classList.add('active');
            
            if (window.innerWidth <= 768) {
                navLinks.classList.remove('active');
                hamburger.querySelector('i').classList.remove('fa-times');
                hamburger.querySelector('i').classList.add('fa-bars');
            }
        });
    });
});
