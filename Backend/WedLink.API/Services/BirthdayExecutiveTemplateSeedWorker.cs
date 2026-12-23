using System.Data;
using Microsoft.EntityFrameworkCore;
using WedLink.DataAccess.Persistence;
using WedLink.DataAccess.Templates;

namespace WedLink.API.Services;

/// <summary>Registers the first code-backed Birthday template in production catalogs.</summary>
public sealed class BirthdayExecutiveTemplateSeedWorker(
    IServiceScopeFactory scopeFactory,
    ILogger<BirthdayExecutiveTemplateSeedWorker> logger) : BackgroundService
{
    private const string TemplateName = "Baby Corp Executive Birthday";
    private const string PackageKey = "birthday-executive-v1";
    private static readonly (string Key, string Name)[] SupportedFeatures =
    [
        ("gallery", "معرض الصور"),
        ("countdown", "العد التنازلي"),
        ("guest-messages", "رسائل التهنئة")
    ];

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try { await SeedIfMissingAsync(stoppingToken); return; }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { return; }
            catch (Exception exception)
            {
                logger.LogError(exception, "Could not seed the Birthday catalog entry. Will retry in 30 seconds.");
                await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);
            }
        }
    }

    private async Task SeedIfMissingAsync(CancellationToken cancellationToken)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<WedLinkDbContext>();
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
            if (await db.TemplateVersions.AnyAsync(version => version.PackageKey == PackageKey, cancellationToken))
            {
                await transaction.CommitAsync(cancellationToken);
                return;
            }

            var featureKeys = SupportedFeatures.Select(feature => feature.Key).ToArray();
            var features = await db.Features.Where(feature => featureKeys.Contains(feature.Key))
                .ToDictionaryAsync(feature => feature.Key, cancellationToken);
            var missing = SupportedFeatures.FirstOrDefault(feature => !features.ContainsKey(feature.Key));
            if (missing != default)
                throw new InvalidOperationException($"Template catalog feature '{missing.Key}' is missing. Apply database migrations first.");

            var template = await db.Templates.FirstOrDefaultAsync(item => item.Name == TemplateName, cancellationToken);
            if (template is null)
            {
                template = new Template
                {
                    Name = TemplateName,
                    Category = "Birthday",
                    Description = "رحلة عيد ميلاد متحركة داخل مقر Baby Corp.",
                    IsActive = true,
                    CreatedAt = DateTimeOffset.UtcNow
                };
                db.Templates.Add(template);
                await db.SaveChangesAsync(cancellationToken);
            }

            var usedVersions = await db.TemplateVersions.Where(version => version.TemplateId == template.TemplateId)
                .Select(version => version.VersionNumber).ToListAsync(cancellationToken);
            var versionNumber = "1.0";
            for (var patch = 1; usedVersions.Contains(versionNumber); patch++) versionNumber = $"1.{patch}";
            var version = new TemplateVersion
            {
                TemplateId = template.TemplateId,
                VersionNumber = versionNumber,
                PackageKey = PackageKey,
                IsActive = true,
                CreatedAt = DateTimeOffset.UtcNow
            };
            db.TemplateVersions.Add(version);
            await db.SaveChangesAsync(cancellationToken);

            db.TemplateFeatures.AddRange(SupportedFeatures.Select(feature => new TemplateFeature
            {
                TemplateVersionId = version.TemplateVersionId,
                FeatureId = features[feature.Key].FeatureId,
                IsEnabled = true,
                MaximumCount = feature.Key == "gallery" ? 12 : null
            }));
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            logger.LogInformation("Seeded {TemplateName} as Birthday version {VersionNumber}.", TemplateName, versionNumber);
        });
    }
}
