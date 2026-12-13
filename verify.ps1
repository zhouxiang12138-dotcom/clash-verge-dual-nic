<#
.SYNOPSIS
    验证 Windows 双网卡 + Clash Verge Rev 分流是否生效
.EXAMPLE
    .\verify.ps1 -DirectIface "以太网 2" -ProxyIface "以太网 3"
#>
param(
    [string]$DirectIface = "以太网 2",
    [string]$ProxyIface  = "以太网 3"
)

Write-Host "=== 网卡跃点数检查 ===" -ForegroundColor Cyan
Get-NetIPInterface -AddressFamily IPv4 |
    Where-Object { $_.InterfaceAlias -in @($DirectIface, $ProxyIface) } |
    Select-Object InterfaceAlias, InterfaceMetric, ConnectionState |
    Format-Table -AutoSize

function Measure-Traffic {
    param([string]$Label, [scriptblock]$Action)
    $b1 = Get-NetAdapterStatistics -Name $DirectIface
    $b2 = Get-NetAdapterStatistics -Name $ProxyIface
    $res = & $Action
    Start-Sleep -Milliseconds 300
    $a1 = Get-NetAdapterStatistics -Name $DirectIface
    $a2 = Get-NetAdapterStatistics -Name $ProxyIface
    $d1 = ($a1.ReceivedBytes - $b1.ReceivedBytes) + ($a1.SentBytes - $b1.SentBytes)
    $d2 = ($a2.ReceivedBytes - $b2.ReceivedBytes) + ($a2.SentBytes - $b2.SentBytes)
    Write-Host "=== $Label ===" -ForegroundColor Green
    Write-Host "响应: $res"
    Write-Host ("{0} 增量: {1:N0} bytes | {2} 增量: {3:N0} bytes`n" -f $DirectIface, $d1, $ProxyIface, $d2)
}

Measure-Traffic "国内直连测试 (阿里云镜像 500KB)" {
    $ip = curl.exe -s --max-time 8 https://myip.ipip.net
    $sz = curl.exe -s --max-time 10 -o NUL -w "%{http_code} %{size_download}B" "https://mirrors.aliyun.com/ubuntu/ls-lR.gz" --range 0-499999
    "$ip | $sz"
}

Measure-Traffic "国外代理测试 (Cloudflare 300KB)" {
    $ip = curl.exe -s --max-time 10 https://api.ipify.org
    $sz = curl.exe -s --max-time 12 -o NUL -w "%{http_code} %{size_download}B" "https://speed.cloudflare.com/__down?bytes=300000"
    "$ip | $sz"
}
