@echo off
title Luminaria - Blazor Server (.NET 10)
cd /d "%~dp0Luminaria.Web"
echo Iniciando Luminaria en http://localhost:5000 ...
start "" "http://localhost:5000"
dotnet run --urls "http://localhost:5000"
