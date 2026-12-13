# PowerShell 5.1 quirks

For AI coding agents running commands on the Windows host. The oracle, DOS and campaign tools
(`tools/oracle`, `tools/dos`, `tools/campaign`) are `.ps1` files for Windows PowerShell 5.1, not
PowerShell 7.

- `&&` and `||` are not statement separators in 5.1. Use `;`, separate commands, or `if`.
- Inline `powershell -Command "..."` loses `$` variables. Write a `.ps1` and run it with `-File`.
- `-File` cannot take a multi-value array from an agent's shell tool; the elements arrive
  comma-joined. Pass one string and split it in the script.
- Never put a backtick inside a double-quoted string. Keep scripts ASCII-only (no em dashes or smart
  quotes) and check them with `[System.Management.Automation.Language.Parser]::ParseFile(...)` before
  running.
- `npm` resolves to `npm.ps1`, which drops the `--`. Use `npm.cmd` when you pass flags after `--`.
- Playwright: see [testing](testing.md#browser-tests). It does not run directly on a Windows host; use Docker there.
