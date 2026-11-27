import type { GeographyRepository } from '../repositories/geography.repository';
import { GeographyError, type NameInput, type NeighborInput } from '../validators/geography.validator';
export class GeographyService {
  constructor(private repository: GeographyRepository) {}
  async requireVillage(id: number) { if (!await this.repository.village(id)) throw new GeographyError(404, 'NOT_FOUND', 'Village not found.'); }
  governorates() { return this.repository.governorates(); }
  async geography(id: number) { const result = await this.repository.geography(id); if (!result) throw new GeographyError(404, 'NOT_FOUND', 'Village not found.'); return result; }
  async names(id: number) { await this.requireVillage(id); return this.repository.names(id); }
  async saveName(id: number, input: Partial<NameInput>, actorId: number, nameId?: number) {
    await this.requireVillage(id);
    if (input.source_id != null && !await this.repository.source(input.source_id)) throw new GeographyError(400, 'INVALID_REFERENCE', 'Source not found.');
    return this.repository.saveName(id, input, actorId, nameId);
  }
  async deleteName(id: number, nameId: number, actorId: number) { await this.requireVillage(id); return this.repository.deleteName(id, nameId, actorId); }
  async neighbors(id: number) { await this.requireVillage(id); return this.repository.neighbors(id); }
  async createNeighbor(id: number, input: NeighborInput, actorId: number) {
    if (id === input.related_village_id) throw new GeographyError(400, 'VALIDATION_ERROR', 'A village cannot relate to itself.');
    await Promise.all([this.requireVillage(id), this.requireVillage(input.related_village_id)]);
    if (await this.repository.pair(id, input.related_village_id)) throw new GeographyError(409, 'CONFLICT', 'Relationship already exists.');
    return this.repository.createNeighbor(id, input, actorId);
  }
  async changeNeighbor(id: number, relationId: number, actorId: number, input?: Partial<NeighborInput>) {
    await this.requireVillage(id);
    if (!await this.repository.neighbor(id, relationId)) throw new GeographyError(404, 'NOT_FOUND', 'Relationship not found.');
    return input
      ? this.repository.updateNeighbor(id, relationId, input, actorId)
      : this.repository.deleteNeighbor(id, relationId, actorId);
  }
}
