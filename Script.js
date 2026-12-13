// Clash Verge Rev 全局扩展脚本（Mihomo / Clash.Meta 内核）
// 功能：Windows 双网卡分流 —— 国内/直连走 DIRECT_IFACE，代理节点走 PROXY_IFACE

var SPLIT_NIC_ENABLE = true;   // 总开关：拔掉副网卡时改为 false 即可切回单网卡模式
var DIRECT_IFACE = "以太网 2"; // 国内 / 直连网卡名称（请与 Get-NetAdapter 输出完全一致）
var PROXY_IFACE = "以太网 3";  // 代理节点出站网卡名称

// 直连网卡使用的 DNS（校园网/内网环境可替换为内网 DNS）
var DIRECT_DNS = ["223.5.5.5", "119.29.29.29"];
// 代理节点域名解析使用的 DNS（通过 PROXY_IFACE 解析，避免直连网络 DNS 污染或拦截）
var PROXY_SERVER_DNS = ["223.5.5.5", "119.29.29.29"];

function bindIface(list, iface) {
  return list.map(function (dns) {
    return dns.indexOf("#") === -1 ? dns + "#" + iface : dns;
  });
}

function main(config, profileName) {
  config.tun = config.tun || {};
  config.tun.enable = true;
  config.tun.stack = "system";
  config.tun["auto-route"] = true;
  config.tun["strict-route"] = !SPLIT_NIC_ENABLE;
  config.tun["auto-detect-interface"] = !SPLIT_NIC_ENABLE;
  config.tun["dns-hijack"] = ["any:53"];

  if (SPLIT_NIC_ENABLE) {
    // 1. 顶层默认出站绑定到直连网卡（所有 DIRECT 流量走 DIRECT_IFACE）
    config["interface-name"] = DIRECT_IFACE;

    // 2. DNS 分流
    if (config.dns) {
      config.dns["default-nameserver"] = bindIface(DIRECT_DNS, DIRECT_IFACE);
      config.dns["nameserver"] = bindIface(DIRECT_DNS, DIRECT_IFACE);
      config.dns["proxy-server-nameserver"] = bindIface(PROXY_SERVER_DNS, PROXY_IFACE);
    }

    // 3. 所有代理节点统一绑定到 PROXY_IFACE
    if (Array.isArray(config.proxies)) {
      config.proxies.forEach(function (p) {
        if (p && typeof p === "object") {
          p["interface-name"] = PROXY_IFACE;
        }
      });
    }

    // 4. 兼容 proxy-providers 订阅方式
    if (config["proxy-providers"] && typeof config["proxy-providers"] === "object") {
      Object.keys(config["proxy-providers"]).forEach(function (k) {
        var prov = config["proxy-providers"][k];
        if (prov && typeof prov === "object") {
          prov.override = prov.override || {};
          prov.override["interface-name"] = PROXY_IFACE;
        }
      });
    }
  }

  return config;
}
