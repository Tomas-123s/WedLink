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
        ("music", "الموسيقى"),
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
            var existingVersions = await db.TemplateVersions
                .Where(version => version.PackageKey == PackageKey)
                .Select(version => version.TemplateVersionId)
                .ToListAsync(cancellationToken);
            if (existingVersions.Count > 0)
            {
                var musicFeatureId = await db.Features.Where(feature => feature.Key == "music")
                    .Select(feature => feature.FeatureId).SingleAsync(cancellationToken);
                foreach (var versionId in existingVersions)
                {
                    if (!await db.TemplateFeatures.AnyAsync(item => item.TemplateVersionId == versionId && item.FeatureId == musicFeatureId, cancellationToken))
                        db.TemplateFeatures.Add(new TemplateFeature
                        {
                            TemplateVersionId = versionId,
                            FeatureId = musicFeatureId,
                            IsEnabled = true,
                            MaximumCount = 1,
                            MaximumFileSizeMb = 20
                        });
                }
                await db.SaveChangesAsync(cancellationToken);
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
                MaximumCount = feature.Key switch { "gallery" => 12, "music" => 1, _ => null },
                MaximumFileSizeMb = feature.Key == "music" ? 20 : null
            }));
            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            logger.LogInformation("Seeded {TemplateName} as Birthday version {VersionNumber}.", TemplateName, versionNumber);
        });
    }
}
