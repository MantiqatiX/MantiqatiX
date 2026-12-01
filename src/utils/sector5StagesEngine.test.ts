import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SECTOR_5_STAGES_ROADMAPS,
  getSector5StagesRoadmap,
  getAllSector5StagesRoadmaps,
} from './sector5StagesEngine';
import { FunctionalGroupId } from '../types';

const ALL_15_SECTORS: FunctionalGroupId[] = [
  'dining',
  'retail',
  'services',
  'healthcare',
  'crafts_maintenance',
  'education_training',
  'real_estate',
  'tourism_hotels',
  'transport_logistics',
  'agriculture_livestock',
  'technology_software',
  'sports_fitness',
  'events_entertainment',
  'legal_financial',
  'industrial_manufacturing',
];

describe('Sector 5-Stages Development Roadmap Engine', () => {
  it('provides 5 developmental stages for all 15 business sectors', () => {
    const allRoadmaps = getAllSector5StagesRoadmaps();
    assert.equal(allRoadmaps.length, 15);

    for (const sectorId of ALL_15_SECTORS) {
      const roadmap = getSector5StagesRoadmap(sectorId);
      assert.ok(roadmap, `Missing roadmap for sector ${sectorId}`);
      assert.equal(roadmap.functionalGroupId, sectorId);
      assert.equal(roadmap.stages.length, 5, `Sector ${sectorId} must have exactly 5 stages`);

      roadmap.stages.forEach((stage, idx) => {
        assert.equal(stage.stageNumber, idx + 1);
        assert.ok(stage.titleAr.length > 3);
        assert.ok(stage.sectorSpecificGoalAr.length > 5);
        assert.ok(stage.deliverablesAr.length >= 2);
        assert.ok(stage.mantyGoIntegrationAr.length > 5);
        assert.ok(stage.expectedKpiAr.length > 2);
      });
    }
  });

  it('maps stages to the 4 subscription tiers (free -> starter -> regular -> advanced)', () => {
    const diningRoadmap = SECTOR_5_STAGES_ROADMAPS.dining;
    assert.equal(diningRoadmap.stages[0].requiredTier, 'free');
    assert.equal(diningRoadmap.stages[1].requiredTier, 'starter');
    assert.equal(diningRoadmap.stages[2].requiredTier, 'regular');
    assert.equal(diningRoadmap.stages[3].requiredTier, 'regular');
    assert.equal(diningRoadmap.stages[4].requiredTier, 'advanced');
  });
});
