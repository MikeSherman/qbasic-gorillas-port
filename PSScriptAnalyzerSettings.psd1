@{
  # Used by .github/workflows/psscriptanalyzer.yml and by:
  #   Invoke-ScriptAnalyzer -Path tools -Recurse -Settings PSScriptAnalyzerSettings.psd1
  # Only style-only rules are excluded. Each has a reason; real findings are fixed in the scripts.
  ExcludeRules = @(
    # 46 hits, all Information: Where-Object/After/npx style calls in internal oracle build scripts.
    # Named parameters would not change behaviour and would make the QBasic patch tables harder to read.
    'PSAvoidUsingPositionalParameters',
    # Helper names such as Get-Rows, Get-Calls and Remove-Frames are private functions inside
    # single-purpose scripts. They are not exported cmdlets, so plural nouns do no harm.
    'PSUseSingularNouns',
    # New-FakeRoot (Pester test) and Remove-Frames (campaign runner) are private helpers that act on
    # temporary or generated folders. ShouldProcess/-WhatIf would add parameters nobody calls.
    'PSUseShouldProcessForStateChangingFunctions',
    # The Pester test counts Get-CimInstance calls from inside a Mock script block, which runs in
    # another scope. A script: variable is not visible there, so $global: is needed. Test code only.
    'PSAvoidGlobalVars',
    # False positives. -MinFreeMB in run-campaign.ps1 is used inside a nested function and loop, which
    # the rule does not follow. capture-stub.ps1 is a test stand-in that must accept the same
    # parameters as the real capture scripts and ignores some of them.
    'PSReviewUnusedParameter'
  )
}
