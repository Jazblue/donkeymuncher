$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$server = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Parse("127.0.0.1"), 8123)
$server.Start()

while ($true) {
  $client = $server.AcceptTcpClient()
  try {
    $stream = $client.GetStream()
    $reader = [IO.StreamReader]::new($stream)
    $request = $reader.ReadLine()
    while ($reader.Peek() -gt -1) {
      $line = $reader.ReadLine()
      if ($line -eq "") { break }
    }

    $path = "index.html"
    if ($request -match "GET\s+/(.*?)\s+HTTP") {
      $path = $Matches[1]
      if ([string]::IsNullOrWhiteSpace($path)) { $path = "index.html" }
    }

    $fullPath = Join-Path $root $path
    if (!(Test-Path -LiteralPath $fullPath -PathType Leaf)) {
      $body = [Text.Encoding]::UTF8.GetBytes("Not found")
      $header = "HTTP/1.1 404 Not Found`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"
    } else {
      $ext = [IO.Path]::GetExtension($fullPath).ToLowerInvariant()
      $type = switch ($ext) {
        ".html" { "text/html; charset=utf-8" }
        ".css" { "text/css; charset=utf-8" }
        ".js" { "application/javascript; charset=utf-8" }
        default { "application/octet-stream" }
      }
      $body = [IO.File]::ReadAllBytes($fullPath)
      $header = "HTTP/1.1 200 OK`r`nContent-Type: $type`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"
    }

    $headBytes = [Text.Encoding]::ASCII.GetBytes($header)
    $stream.Write($headBytes, 0, $headBytes.Length)
    $stream.Write($body, 0, $body.Length)
  } finally {
    $client.Close()
  }
}
