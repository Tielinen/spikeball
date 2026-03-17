@echo off
echo.
echo Select Shopify dev mode:
echo 1 - Normal
echo 2 - With --theme-editor-sync
echo 3 - Pull live theme
echo.

set /p choice=Enter option (1, 2 or 3): 

if "%choice%"=="1" (
    shopify theme dev --store spikeball
    goto :eof
)

if "%choice%"=="2" (
    shopify theme dev --store spikeball --theme-editor-sync
    goto :eof
)

if "%choice%"=="3" (
    shopify theme pull --store spikeball --live
    goto :eof
)

echo Invalid selection.
pause