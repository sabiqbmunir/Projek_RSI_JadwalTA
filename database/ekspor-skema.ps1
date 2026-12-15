<#
  Ekspor skema lengkap database (tabel, kunci, index, trigger, view, prosedur; TANPA data)
  ke satu file SQL yang urut dependensinya. Dipakai untuk membuat database/00_skema_lengkap.sql
  agar file SQL di repo selalu sama dengan database yang sebenarnya.

  Windows auth (SQL Server lokal):
    powershell -File database/ekspor-skema.ps1 -Server localhost
  SQL auth (DB bersama, password diambil dari variabel lingkungan DB_PASSWORD):
    $env:DB_PASSWORD = '...'; powershell -File database/ekspor-skema.ps1 -Server 172.22.118.235 -User sa
#>
param(
  [string]$Server = 'localhost',
  [string]$Database = 'Penjadwalan Tugas Akhir',
  [string]$User = '',
  [string]$Output = (Join-Path $PSScriptRoot '00_skema_lengkap.sql')
)

$ErrorActionPreference = 'Stop'
[void][Reflection.Assembly]::LoadWithPartialName('Microsoft.SqlServer.Smo')

$srv = New-Object Microsoft.SqlServer.Management.Smo.Server $Server
if ($User) {
  $srv.ConnectionContext.LoginSecure = $false
  $srv.ConnectionContext.Login = $User
  $srv.ConnectionContext.Password = $env:DB_PASSWORD
}
$srv.ConnectionContext.TrustServerCertificate = $true
$db = $srv.Databases[$Database]
if (-not $db) { throw "Database '$Database' tidak ditemukan di $Server" }

$scr = New-Object Microsoft.SqlServer.Management.Smo.Scripter $srv
$o = $scr.Options
$o.ScriptSchema = $true; $o.ScriptData = $false
$o.DriAll = $true; $o.Indexes = $true; $o.Triggers = $true
$o.IncludeHeaders = $false; $o.ScriptBatchTerminator = $true
$o.NoCollation = $true; $o.IncludeIfNotExists = $true
$o.SchemaQualify = $true; $o.ExtendedProperties = $false; $o.AnsiPadding = $false

$tables = @($db.Tables | Where-Object { -not $_.IsSystemObject } | Sort-Object Name)
$dw = New-Object Microsoft.SqlServer.Management.Smo.DependencyWalker $srv
$tree = $dw.DiscoverDependencies([Microsoft.SqlServer.Management.Smo.SqlSmoObject[]]$tables, $true)
$urutTabel = @($dw.WalkDependencies($tree) | ForEach-Object { $_.Urn } |
  Where-Object { $_.Type -eq 'Table' })

$sb = New-Object System.Text.StringBuilder
[void]$sb.AppendLine('/* =====================================================================')
[void]$sb.AppendLine("   00_skema_lengkap.sql  -  skema database [$Database] (tanpa data)")
[void]$sb.AppendLine("   Dihasilkan otomatis oleh database/ekspor-skema.ps1 pada $(Get-Date -Format 'yyyy-MM-dd HH:mm').")
[void]$sb.AppendLine('   Jangan diedit manual: ubah database lewat skrip migrasi bernomor, lalu ekspor ulang.')
[void]$sb.AppendLine('   ===================================================================== */')
[void]$sb.AppendLine("IF DB_ID(N'$Database') IS NULL CREATE DATABASE [$Database];")
[void]$sb.AppendLine('GO')
[void]$sb.AppendLine("USE [$Database];")
[void]$sb.AppendLine('GO')
[void]$sb.AppendLine('SET ANSI_NULLS ON;')
[void]$sb.AppendLine('SET QUOTED_IDENTIFIER ON;')
[void]$sb.AppendLine('GO')

function Tulis-Objek($obj, $judul) {
  [void]$sb.AppendLine('')
  [void]$sb.AppendLine("/* ---------- $judul ---------- */")
  foreach ($baris in $scr.Script([Microsoft.SqlServer.Management.Sdk.Sfc.Urn[]]@($obj.Urn))) {
    if ($baris -match '^SET (ANSI_NULLS|QUOTED_IDENTIFIER)') { continue }
    [void]$sb.AppendLine($baris)
    [void]$sb.AppendLine('GO')
  }
}

foreach ($urn in $urutTabel) {
  $t = $srv.GetSmoObject($urn)
  Tulis-Objek $t "TABEL dbo.$($t.Name)"
}
foreach ($v in @($db.Views | Where-Object { -not $_.IsSystemObject } | Sort-Object Name)) {
  Tulis-Objek $v "VIEW dbo.$($v.Name)"
}
foreach ($p in @($db.StoredProcedures | Where-Object { -not $_.IsSystemObject } | Sort-Object Name)) {
  Tulis-Objek $p "PROSEDUR dbo.$($p.Name)"
}

[System.IO.File]::WriteAllText($Output, $sb.ToString(), (New-Object System.Text.UTF8Encoding $false))
"Skema ditulis ke $Output ($($urutTabel.Count) tabel)"
