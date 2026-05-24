// api/join.js - 发送邮件版本
const nodemailer = require('nodemailer');

// 创建邮件传输器
const transporter = nodemailer.createTransport({
  host: 'smtp.163.com',      // 163邮箱SMTP服务器
  port: 465,                  // 端口
  secure: true,               // 使用SSL
  auth: {
    user: process.env.EMAIL_USER,      // 你的163邮箱地址（环境变量）
    pass: process.env.EMAIL_PASS       // 你的163邮箱授权码（环境变量）
  }
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      message: '只允许POST请求'
    });
  }

  try {
    const {
      name,
      age,
      email,
      qq,
      expertise,
      version,
      experience,
      playTime,
      portfolio,
      introduction
    } = req.body;

    // 验证必填字段
    if (!name || !age || !email || !qq || !expertise || !introduction) {
      return res.status(400).json({
        success: false,
        message: '请填写所有必填字段'
      });
    }

    // 年龄验证
    if (parseInt(age) < 12) {
      return res.status(400).json({
        success: false,
        message: '申请人需年满12周岁'
      });
    }

    // 构建邮件HTML内容
    const currentTime = new Date().toLocaleString('zh-CN', {
      timeZone: 'Asia/Shanghai'
    });

    const mailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>北境团队新申请</title>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #d1e3ff; border-radius: 10px; background: #f0f7ff; }
          h2 { color: #1a6aa9; border-left: 4px solid #1a6aa9; padding-left: 15px; }
          .field { margin-bottom: 15px; }
          .label { font-weight: bold; color: #1a6aa9; width: 120px; display: inline-block; }
          .value { display: inline-block; }
          hr { border: none; border-top: 1px solid #d1e3ff; margin: 20px 0; }
          .footer { font-size: 12px; color: #777; text-align: center; margin-top: 20px; }
        </style>
      </head>
      <body>
        <div class="container">
          <h2>🎮 北境团队新申请</h2>
          <hr>
          <div class="field"><span class="label">姓名/ID：</span><span class="value">${escapeHtml(name)}</span></div>
          <div class="field"><span class="label">年龄：</span><span class="value">${escapeHtml(age)}岁</span></div>
          <div class="field"><span class="label">邮箱：</span><span class="value">${escapeHtml(email)}</span></div>
          <div class="field"><span class="label">QQ：</span><span class="value">${escapeHtml(qq)}</span></div>
          <div class="field"><span class="label">擅长领域：</span><span class="value">${escapeHtml(expertise)}</span></div>
          <div class="field"><span class="label">游戏版本：</span><span class="value">${escapeHtml(version)}</span></div>
          <div class="field"><span class="label">游戏经验：</span><span class="value">${escapeHtml(experience)}</span></div>
          <div class="field"><span class="label">每周时间：</span><span class="value">${escapeHtml(playTime)}小时</span></div>
          <div class="field"><span class="label">作品展示：</span><span class="value">${portfolio ? escapeHtml(portfolio) : '未提供'}</span></div>
          <div class="field"><span class="label">自我介绍：</span><div style="margin-top: 5px; background: white; padding: 10px; border-radius: 5px;">${escapeHtml(introduction).replace(/\n/g, '<br>')}</div></div>
          <hr>
          <div class="field"><span class="label">申请时间：</span><span class="value">${currentTime}</span></div>
          <div class="field"><span class="label">IP地址：</span><span class="value">${req.headers['x-forwarded-for'] || req.socket.remoteAddress || '未知'}</span></div>
          <div class="footer">此邮件由北境团队招募系统自动发送，请勿直接回复。</div>
        </div>
      </body>
      </html>
    `;

    // 纯文本版本（备用）
    const mailText = `
北境团队新申请
================
姓名/ID：${name}
年龄：${age}岁
邮箱：${email}
QQ：${qq}
擅长领域：${expertise}
游戏版本：${version}
游戏经验：${experience}
每周时间：${playTime}小时
作品展示：${portfolio || '未提供'}
自我介绍：${introduction}
申请时间：${currentTime}
IP地址：${req.headers['x-forwarded-for'] || req.socket.remoteAddress || '未知'}
    `;

    // 发送邮件给自己
    await transporter.sendMail({
      from: `"北境团队招募系统" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_USER,        // 发给自己
      subject: `【北境招募】新申请 - ${name}`,
      text: mailText,
      html: mailHtml
    });

    // 记录日志（可选）
    console.log(`✅ 新申请已发送邮件：${name} (${email})`);

    // 返回成功
    return res.status(200).json({
      success: true,
      message: '🎉 申请提交成功！我们将在3-5个工作日内审核您的申请，请保持QQ/邮箱畅通。'
    });

  } catch (error) {
    console.error('❌ 表单处理错误:', error);
    return res.status(500).json({
      success: false,
      message: '服务器错误，请稍后重试。如果问题持续，请联系管理员。'
    });
  }
}

// 简单的防XSS转义函数
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
