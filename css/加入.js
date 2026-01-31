// js/join.js - 加入页面专用JavaScript

// 页面加载完成后的初始化
document.addEventListener('DOMContentLoaded', function() {
    // 移动端菜单切换（继承自主样式）
    const hamburger = document.getElementById('hamburger');
    const navLinks = document.querySelector('.nav-links');
    
    if (hamburger) {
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
    }
    
    // 擅长领域卡片点击事件
    document.querySelectorAll('.select-btn').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            const expertise = this.getAttribute('data-expertise');
            
            // 找到对应的单选按钮
            let radio;
            switch(expertise) {
                case '建筑师':
                    radio = document.getElementById('expertise_architect');
                    break;
                case '红石大师':
                    radio = document.getElementById('expertise_redstone');
                    break;
                case '视频创作者':
                    radio = document.getElementById('expertise_video');
                    break;
                case '矿工':
                    radio = document.getElementById('expertise_miner');
                    break;
                case '冒险家(PVP,PVE)':
                    radio = document.getElementById('expertise_adventurer');
                    break;
            }
            
            if (radio) {
                radio.checked = true;
                
                // 触发change事件
                const event = new Event('change');
                radio.dispatchEvent(event);
                
                // 高亮显示选中的卡片
                highlightExpertiseCard(expertise);
            }
            
            // 滚动到表单位置
            document.getElementById('applicationForm').scrollIntoView({
                behavior: 'smooth'
            });
        });
    });
    
    // 擅长领域单选按钮change事件
    document.querySelectorAll('input[name="expertise"]').forEach(radio => {
        radio.addEventListener('change', function() {
            const expertise = this.value;
            highlightExpertiseCard(expertise);
        });
    });
    
    // 高亮擅长领域卡片
    function highlightExpertiseCard(expertise) {
        // 移除所有卡片的高亮
        document.querySelectorAll('.expertise-card').forEach(card => {
            card.classList.remove('selected');
            const btn = card.querySelector('.select-btn');
            if (btn) {
                btn.classList.remove('selected');
                btn.textContent = '选择此领域';
            }
        });
        
        // 高亮选中的卡片
        document.querySelectorAll('.expertise-card').forEach(card => {
            const cardExpertise = card.getAttribute('data-expertise');
            if (cardExpertise === expertise) {
                card.classList.add('selected');
                const btn = card.querySelector('.select-btn');
                if (btn) {
                    btn.classList.add('selected');
                    btn.textContent = '✓ 已选择';
                }
            }
        });
    }
    
    // 常见问题展开/收起
    document.querySelectorAll('.faq-question').forEach(question => {
        question.addEventListener('click', function() {
            const faqItem = this.parentElement;
            const answer = this.nextElementSibling;
            
            // 关闭其他打开的FAQ
            document.querySelectorAll('.faq-item').forEach(item => {
                if (item !== faqItem) {
                    item.classList.remove('active');
                    item.querySelector('.faq-answer').classList.remove('active');
                }
            });
            
            // 切换当前FAQ
            faqItem.classList.toggle('active');
            answer.classList.toggle('active');
        });
    });
    
    // 表单提交处理
    const joinForm = document.getElementById('joinForm');
    const successModal = document.getElementById('successModal');
    const modalClose = document.getElementById('modalClose');
    
    if (joinForm) {
        joinForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            // 验证年龄
            const age = parseInt(document.getElementById('applicantAge').value);
            if (age < 12) {
                alert('申请人需年满12周岁');
                return;
            }
            
            // 验证擅长领域已选择
            const selectedExpertise = document.querySelector('input[name="expertise"]:checked');
            if (!selectedExpertise) {
                alert('请选择最擅长领域');
                return;
            }
            
            // 验证游戏版本
            const selectedVersion = document.querySelector('input[name="version"]:checked');
            if (!selectedVersion) {
                alert('请选择主要游玩版本');
                return;
            }
            
            // 显示加载状态
            const submitBtn = joinForm.querySelector('.submit-btn');
            const originalText = submitBtn.textContent;
            submitBtn.textContent = '提交中...';
            submitBtn.classList.add('loading');
            submitBtn.disabled = true;
            
            // 收集表单数据
            const formData = {
                name: document.getElementById('applicantName').value.trim(),
                age: document.getElementById('applicantAge').value.trim(),
                email: document.getElementById('applicantEmail').value.trim(),
                qq: document.getElementById('applicantQQ').value.trim(),
                expertise: selectedExpertise.value,
                version: selectedVersion.value,
                experience: document.getElementById('experience').value,
                playTime: document.getElementById('playTime').value,
                portfolio: document.getElementById('portfolio').value.trim() || '未提供',
                introduction: document.getElementById('introduction').value.trim()
            };
            
            // 发送到API
            fetch('/api/join', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(formData)
            })
            .then(async response => {
                const data = await response.json();
                if (response.ok) {
                    if (data.success) {
                        console.log('申请提交成功:', data);
                        successModal.style.display = 'flex';
                        joinForm.reset();
                        
                        // 重置擅长领域卡片高亮
                        document.querySelectorAll('.expertise-card').forEach(card => {
                            card.classList.remove('selected');
                            const btn = card.querySelector('.select-btn');
                            if (btn) {
                                btn.classList.remove('selected');
                                btn.textContent = '选择此领域';
                            }
                        });
                    } else {
                        alert('提交失败：' + data.message);
                    }
                } else {
                    throw new Error(data.message || '网络错误');
                }
            })
            .catch(error => {
                console.error('提交错误:', error);
                alert('提交失败：' + error.message);
            })
            .finally(() => {
                // 恢复按钮状态
                submitBtn.textContent = originalText;
                submitBtn.classList.remove('loading');
                submitBtn.disabled = false;
            });
        });
    }
    
    // 关闭模态框
    if (modalClose) {
        modalClose.addEventListener('click', function() {
            successModal.style.display = 'none';
        });
    }
    
    // 点击模态框外部关闭
    if (successModal) {
        successModal.addEventListener('click', function(e) {
            if (e.target === successModal) {
                successModal.style.display = 'none';
            }
        });
    }
    
    // 导航链接点击效果
    document.querySelectorAll('.nav-links a').forEach(link => {
        link.addEventListener('click', function(e) {
            // 移除所有active类
            document.querySelectorAll('.nav-links a').forEach(item => {
                item.classList.remove('active');
            });
            
            // 为当前点击的链接添加active类
            this.classList.add('active');
            
            // 如果是移动端，点击后关闭菜单
            if (window.innerWidth <= 768 && navLinks) {
                navLinks.classList.remove('active');
                if (hamburger) {
                    hamburger.querySelector('i').classList.remove('fa-times');
                    hamburger.querySelector('i').classList.add('fa-bars');
                }
            }
        });
    });
});
