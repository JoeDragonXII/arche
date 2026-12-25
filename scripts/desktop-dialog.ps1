# Drive only the test executable's own native dialogs. Never send global keys.
param(
    [Parameter(Mandatory)][int]$AppPid,
    [Parameter(Mandatory)][ValidateSet('cancel','discard','save','close','accept')][string]$Action,
    [Parameter(Mandatory)][string]$Sandbox
)
$ErrorActionPreference = 'Stop'
$process = Get-Process -Id $AppPid
if ($process.Path -ne (Join-Path $Sandbox 'arche-desktop.exe')) { throw 'Wrong test process' }
if ($Action -eq 'close') {
    if (!$process.CloseMainWindow()) {throw 'Window did not accept close request'}
    exit
}
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
Add-Type -TypeDefinition '
using System;
using System.Runtime.InteropServices;
public class ArcheTest {
 [DllImport("user32.dll")]public static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);
 [DllImport("user32.dll")]public static extern IntPtr GetDlgItem(IntPtr h,int id);
}'
$element = [System.Windows.Automation.AutomationElement]
$scope = [System.Windows.Automation.TreeScope]::Descendants
$main = $element::FromHandle($process.MainWindowHandle)
$condition = [System.Windows.Automation.PropertyCondition]::new($element::ClassNameProperty,'#32770')
for ($i=0; $i -lt 50; $i++) {
    $dialog = $main.FindFirst($scope,$condition)
    if ($dialog) {break}
    Start-Sleep -Milliseconds 100
}
if (!$dialog -or $dialog.Current.ProcessId -ne $AppPid) {throw 'Expected a modal owned by the test process'}
$id = switch($Action) {
    'cancel' {2}
    'discard' {7}
    'save' {6}
    'accept' {
        $toolbars = $dialog.FindAll($scope,[System.Windows.Automation.PropertyCondition]::new($element::ClassNameProperty,'ToolbarWindow32'))
        $addresses = @($toolbars | ForEach-Object {$_.Current.Name})
        if (!($addresses | Where-Object {$_.EndsWith($Sandbox)})) {throw "Save folder is not the test sandbox: $addresses"}
        1
    }
}
$button = [ArcheTest]::GetDlgItem($dialog.Current.NativeWindowHandle,$id)
if (!$button -or ![ArcheTest]::PostMessage($button,245,0,0)) {throw 'Dialog action failed'}
