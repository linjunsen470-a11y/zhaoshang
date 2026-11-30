const config = require('./config.js');

App({
  globalData: {
    userInfo: {
      nickname: '',
      avatarUrl: '/images/tab_my.png',
      phone: ''
    },
    advisorPhone: config.ADVISOR_PHONE,
    apiUrl: config.API_URL,
    envVersion: config.ENV_VERSION,
    devOpenId: config.DEV_OPEN_ID,
    configError: config.CONFIG_ERROR,
    useLocalMock: config.USE_LOCAL_MOCK
  },

  onLaunch() {
    const runtime = config.refreshRuntimeConfig();
    this.globalData.apiUrl = runtime.API_URL;
    this.globalData.envVersion = runtime.ENV_VERSION;
    this.globalData.devOpenId = runtime.DEV_OPEN_ID;
    this.globalData.configError = runtime.CONFIG_ERROR;
    this.globalData.useLocalMock = runtime.USE_LOCAL_MOCK;
    if (config.CONFIG_ERROR) {
      wx.showModal({
        title: '运行环境未配置',
        content: config.CONFIG_ERROR,
        showCancel: false
      });
    }
  },

  onError(message) {
    console.error('MiniProgram runtime error:', message);
  },

  callAdvisor(phoneNumber) {
    const phone = phoneNumber || this.globalData.advisorPhone || config.ADVISOR_PHONE;
    const contact = phone === config.ADVISOR_PHONE ? `${phone} ${config.ADVISOR_NAME}` : phone;
    wx.showActionSheet({
      itemList: [`呼叫顾问：${contact}`, '复制电话'],
      success: (res) => {
        if (res.tapIndex === 0) {
          wx.makePhoneCall({
            phoneNumber: phone,
            success: () => wx.showToast({ title: '正在拨打...', icon: 'none', duration: 1500 }),
            fail: () => {
              wx.setClipboardData({
                data: phone,
                success: () => {
                  wx.showToast({
                    title: '拨打失败，号码已复制',
                    icon: 'none',
                    duration: 2500
                  });
                }
              });
            }
          });
        } else if (res.tapIndex === 1) {
          wx.setClipboardData({
            data: phone,
            success: () => {
              wx.showToast({
                title: '电话号码已复制',
                icon: 'none',
                duration: 2000
              });
            }
          });
        }
      }
    });
  }
});
