# Clash Verge Rev Windows 双网卡分流方案

在 Windows 双网卡环境下（例如：**有线校园网/宽带 + 手机 USB 共享网络/第二条宽带**），实现：

- **国内 / 直连流量（`DIRECT`）** → 走指定默认网卡（示例：`以太网 2`）
- **国外 / 代理流量（`PROXY`）** → 走另一张网卡（示例：`以太网 3`）

适用于 **Clash Verge Rev**（Mihomo / Clash.Meta 内核），兼容 **TUN 模式** 与 **系统代理模式**。

---

## 核心原理

1. **Windows 路由层**：通过修改网卡 IPv4 **接口跃点数（Metric）**，让国内/直连网卡（`以太网 2`）成为系统默认出口。
2. **Clash 节点层**：不把顶层 `interface-name` 设成代理网卡（否则 `DIRECT` 也会跟着走代理网卡），而是：
   - 顶层 `interface-name` 绑定 **直连网卡**（`以太网 2`）；
   - 通过全局扩展脚本 `Script.js` 为所有 **代理节点**（含 `proxies` 和 `proxy-providers`）统一注入 `interface-name: "以太网 3"`；
   - DNS 分流：普通/国内解析走直连网卡，代理节点域名解析（`proxy-server-nameserver`）走代理网卡，彻底绕开校园网等受限环境的 DNS 限制或污染。

---

## 第一步：确认网卡名称并设置跃点数

### 1. 查看精确网卡名称（注意空格！）
Windows 中文版默认网卡名通常带有空格（如 `以太网 2`、`以太网 3`），请以 PowerShell 输出为准：

```powershell
Get-NetAdapter | Select-Object Name, InterfaceDescription, Status
```

### 2. 设置 IPv4 跃点数（数值越小优先级越高）
1. 按 `Win + R` 输入 `ncpa.cpl` 回车，打开「网络连接」。
2. 右键 **直连网卡（如 `以太网 2`）** → 属性 → 双击 **Internet 协议版本 4 (TCP/IPv4)** → **高级** → 取消勾选「自动跃点」，将接口跃点数改为 **`10`**，确定保存。
3. 右键 **代理网卡（如 `以太网 3`）** → 同样路径，取消勾选「自动跃点」，将接口跃点数改为 **`50`**，确定保存。

验证跃点数是否生效：

```powershell
Get-NetIPInterface -AddressFamily IPv4 | Where-Object { $_.ConnectionState -eq 'Connected' } | Select-Object InterfaceAlias, InterfaceMetric
```

---

## 第二步：配置 Clash Verge Rev

1. 打开 **Clash Verge Rev** → **订阅（Profiles）**。
2. 右键顶部 **全局扩展覆写配置（Merge）** → 编辑，填入本仓库中的 [`Merge.yaml`](./Merge.yaml)（按需修改网卡名与 DNS）。
3. 右键顶部 **全局扩展脚本（Script）** → 编辑，填入本仓库中的 [`Script.js`](./Script.js)，修改文件顶部的网卡名称：

```javascript
var SPLIT_NIC_ENABLE = true;       // 一键开关：拔掉副网卡时改为 false 即可切回单网卡
var DIRECT_IFACE = "以太网 2";     // 国内/直连网卡名称（与 Get-NetAdapter 一致）
var PROXY_IFACE = "以太网 3";      // 代理节点出站网卡名称
```

4. **重载配置**：点击当前使用的订阅重新加载（或在「设置」中点击**重启内核**）。
5. **代理模式选择**：在「代理」页面将模式切换为 **规则（Rule）**。

---

## 第三步：验证分流是否生效

### 方法一：运行本仓库的一键验证脚本
在 PowerShell 中运行 [`verify.ps1`](./verify.ps1)：

```powershell
.\verify.ps1 -DirectIface "以太网 2" -ProxyIface "以太网 3"
```

脚本会分别下载国内与国外测试资源，并统计两张网卡的实时流量增量与出口 IP。正常情况下：
- 国内直连测试 → `以太网 2` 字节数大幅增加，`以太网 3` 几乎无变化
- 国外代理测试 → `以太网 3` 字节数大幅增加，`以太网 2` 几乎无变化

### 方法二：任务管理器直观观察
打开 **任务管理器 → 性能**，分别浏览国内网站（如 B 站、百度）与国外网站（如 YouTube、Google），观察两张以太网网卡的吞吐曲线是否按预期分流。

---

## 常见问题（FAQ）

### 1. 代理模式一定要选「规则（Rule）」吗？
**是的。**
- **规则（Rule）**：国内命中 `DIRECT` 走 `以太网 2`，国外命中代理走 `以太网 3`（正常分流）。
- **全局（Global）**：所有流量（含国内）全部走代理节点，即全走 `以太网 3`。
- **直连（Direct）**：所有流量不走代理，全部走 `以太网 2`。

### 2. 拔掉手机 / 断开副网卡后怎么办？
打开全局扩展脚本 `Script.js`，将第 5 行的 `SPLIT_NIC_ENABLE` 改为 `false`，保存并重载订阅即可一键恢复普通单网卡模式。

### 3. 开启 TUN 模式需要注意什么？
- 建议将 `tun.strict-route` 设为 `false`，避免多网卡路由冲突。
- 顶层 `interface-name` 设为直连网卡后，即使 UI 覆写了 `auto-detect-interface`，配合系统跃点数依然可以稳定分流。

---

## License

MIT
