using Luminaria.Web.Components;
using Luminaria.Web.Repositories;
using Luminaria.Web.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddRazorComponents()
    .AddInteractiveServerComponents();

// Repository + Service + Dependency Injection (arquitectura oficial del PRD v2.1)
builder.Services.AddSingleton<ICatalogoRepository, InMemoryCatalogoRepository>();
builder.Services.AddSingleton<CalculoService>();
builder.Services.AddSingleton<SimuladorService>();
builder.Services.AddSingleton<IngestaService>();
builder.Services.AddScoped<LuminariaSessionService>();

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error", createScopeForErrors: true);
}

app.UseStatusCodePagesWithReExecute("/not-found", createScopeForStatusCodePages: true);
app.UseAntiforgery();

app.MapStaticAssets();
app.MapRazorComponents<App>()
    .AddInteractiveServerRenderMode();

app.Run();
