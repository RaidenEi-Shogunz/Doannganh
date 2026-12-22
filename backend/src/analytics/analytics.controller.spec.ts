import 'reflect-metadata';
import { VaiTro } from '../common/enums';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { AnalyticsController } from './analytics.controller';

describe('AnalyticsController access policy', () => {
  const adminOnlyHandlers = [
    ['outcomes', AnalyticsController.prototype.outcomes],
    ['start support', AnalyticsController.prototype.startSupport],
    ['topic risk', AnalyticsController.prototype.topicRisk],
    ['capture cohort', AnalyticsController.prototype.snapshotRisk],
    ['measure cohort', AnalyticsController.prototype.measureRisk],
    ['overview', AnalyticsController.prototype.getOverview],
    ['predictive risk', AnalyticsController.prototype.getPredictiveRisk],
    ['progress-defense correlation', AnalyticsController.prototype.getProgressDefenseCorrelation],
    ['publication productivity', AnalyticsController.prototype.getPublicationProductivity],
    ['publication trends', AnalyticsController.prototype.getPublicationTrends],
    ['major distribution', AnalyticsController.prototype.getMajorsDistribution],
    ['supervisor workload', AnalyticsController.prototype.getSupervisorWorkload],
    ['text screening', AnalyticsController.prototype.checkPlagiarism],
    ['dashboard export', AnalyticsController.prototype.exportDashboard],
  ] as const;

  it.each(adminOnlyHandlers)('%s requires the Admin role', (_name, handler) => {
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([VaiTro.Admin]);
  });

  it('keeps SLA warnings scoped to admins and lecturers', () => {
    expect(Reflect.getMetadata(ROLES_KEY, AnalyticsController.prototype.getSlaWarnings))
      .toEqual([VaiTro.Admin, VaiTro.GiangVien]);
  });
});
