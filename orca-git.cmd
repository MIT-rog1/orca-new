@echo off
git --git-dir="%~dp0.orca-version-history" --work-tree="%~dp0." %*
