#!/bin/bash
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BASE="http://127.0.0.1:5173"
shot() {
  local name="$1" url="$2" w="$3" h="$4" profile="${5:-/Users/harryma/DeepSeekHarness/.work/chrome-profile}"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --no-sandbox \
    --user-data-dir="$profile" --window-size=$w,$h --virtual-time-budget=9000 \
    --screenshot=/Users/harryma/DeepSeekHarness/.work/shots/$name.png "$BASE$url" >/dev/null 2>&1
  echo "  $name"
}
rm -rf /Users/harryma/DeepSeekHarness/.work/cp-login
shot 01_login        "/"                                    1440 900  /Users/harryma/DeepSeekHarness/.work/cp-login
shot 02_home         "/?mock=1"                             1440 900
shot 03_home_chat    "/?mock=1&conv=1"                      1440 1000
shot 04_profile      "/me?mock=1&tab=profile"               1440 1400
shot 05_info         "/me?mock=1&tab=info"                  1440 1150
shot 06_info_list    "/me?mock=1&tab=info"                  1440 2600
shot 07_documents    "/me?mock=1&tab=documents"             1440 900
shot 08_accounts     "/me?mock=1&tab=accounts"              1440 900
shot 09_companies    "/me?mock=1&tab=companies"             1440 1000
shot 10_settings     "/me?mock=1&tab=settings"              1440 2100
shot 11_matches      "/me?mock=1&tab=matchjobs"             1440 1300
shot 12_jobs         "/me?mock=1&tab=matchjobs&view=jobs"   1440 1200
shot 13_applications "/me?mock=1&tab=applications"          1440 900
shot 14_tasks        "/me?mock=1&tab=tasks"                 1440 1200
shot 15_admin        "/admin?mock=1"                        1440 1000
shot 16_match_detail "/me?mock=1&tab=matchjobs&expand=1"    1440 1700
