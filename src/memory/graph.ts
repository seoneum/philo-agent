import { randomUUID } from 'crypto';
import type { IDatabase } from '../ports/database.js';

export type NodeType = 'concept' | 'claim' | 'argument' | 'question';
export type RelationType = 'supports' | 'attacks' | 'clarifies' | 'depends-on' | 'analogous-to' | 'answers';
export type Modality = 'asserted' | 'considered' | 'rejected' | 'uncertain';

export interface Concept {
  conceptId: string;
  name: string;
  definition?: string;
  artifactId?: string;
  userId: string;
  sessionId: string;
  createdAt: string;
}

export interface Claim {
  claimId: string;
  content: string;
  modality: Modality;
  artifactId?: string;
  userId: string;
  sessionId: string;
  createdAt: string;
}

export interface Argument {
  argumentId: string;
  conclusion: string;
  premises: string[];
  artifactId?: string;
  userId: string;
  sessionId: string;
  createdAt: string;
}

export interface Question {
  questionId: string;
  content: string;
  resolutionCriteria?: string;
  resolved: boolean;
  artifactId?: string;
  userId: string;
  sessionId: string;
  createdAt: string;
}

export interface GraphEdge {
  edgeId: string;
  sourceId: string;
  sourceType: NodeType;
  targetId: string;
  targetType: NodeType;
  relationType: RelationType;
  weight: number;
  createdAt: string;
}

/**
 * Knowledge graph CRUD operations
 */
export class KnowledgeGraph {
  constructor(private db: IDatabase) {}

  // === Concepts ===
  
  createConcept(name: string, definition?: string, options: { artifactId?: string; userId?: string; sessionId?: string } = {}): Concept {
    const conceptId = randomUUID();
    this.db.run(
      `INSERT INTO concepts (concept_id, name, definition, artifact_id, user_id, session_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [conceptId, name, definition ?? null, options.artifactId ?? null, options.userId ?? 'default', options.sessionId ?? 'default']
    );
    return this.getConcept(conceptId)!;
  }

  getConcept(conceptId: string): Concept | undefined {
    const row = this.db.queryOne<any>('SELECT * FROM concepts WHERE concept_id = ?', [conceptId]);
    if (!row) return undefined;
    return {
      conceptId: row.concept_id,
      name: row.name,
      definition: row.definition ?? undefined,
      artifactId: row.artifact_id ?? undefined,
      userId: row.user_id,
      sessionId: row.session_id,
      createdAt: row.created_at,
    };
  }

  findConceptByName(name: string): Concept | undefined {
    const row = this.db.queryOne<any>('SELECT * FROM concepts WHERE name = ?', [name]);
    if (!row) return undefined;
    return this.getConcept(row.concept_id);
  }

  // === Claims ===

  createClaim(content: string, modality: Modality, options: { artifactId?: string; userId?: string; sessionId?: string } = {}): Claim {
    const claimId = randomUUID();
    this.db.run(
      `INSERT INTO claims (claim_id, content, modality, artifact_id, user_id, session_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [claimId, content, modality, options.artifactId ?? null, options.userId ?? 'default', options.sessionId ?? 'default']
    );
    return this.getClaim(claimId)!;
  }

  getClaim(claimId: string): Claim | undefined {
    const row = this.db.queryOne<any>('SELECT * FROM claims WHERE claim_id = ?', [claimId]);
    if (!row) return undefined;
    return {
      claimId: row.claim_id,
      content: row.content,
      modality: row.modality,
      artifactId: row.artifact_id ?? undefined,
      userId: row.user_id,
      sessionId: row.session_id,
      createdAt: row.created_at,
    };
  }

  listClaimsByModality(modality: Modality): Claim[] {
    const rows = this.db.query<any>('SELECT * FROM claims WHERE modality = ?', [modality]);
    return rows.map(r => this.getClaim(r.claim_id)!);
  }

  // === Arguments ===

  createArgument(conclusion: string, premises: string[], options: { artifactId?: string; userId?: string; sessionId?: string } = {}): Argument {
    const argumentId = randomUUID();
    this.db.run(
      `INSERT INTO arguments (argument_id, conclusion, premises, artifact_id, user_id, session_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [argumentId, conclusion, JSON.stringify(premises), options.artifactId ?? null, options.userId ?? 'default', options.sessionId ?? 'default']
    );
    return this.getArgument(argumentId)!;
  }

  getArgument(argumentId: string): Argument | undefined {
    const row = this.db.queryOne<any>('SELECT * FROM arguments WHERE argument_id = ?', [argumentId]);
    if (!row) return undefined;
    return {
      argumentId: row.argument_id,
      conclusion: row.conclusion,
      premises: row.premises ? JSON.parse(row.premises) : [],
      artifactId: row.artifact_id ?? undefined,
      userId: row.user_id,
      sessionId: row.session_id,
      createdAt: row.created_at,
    };
  }

  // === Questions ===

  createQuestion(content: string, resolutionCriteria?: string, options: { artifactId?: string; userId?: string; sessionId?: string } = {}): Question {
    const questionId = randomUUID();
    this.db.run(
      `INSERT INTO questions (question_id, content, resolution_criteria, artifact_id, user_id, session_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [questionId, content, resolutionCriteria ?? null, options.artifactId ?? null, options.userId ?? 'default', options.sessionId ?? 'default']
    );
    return this.getQuestion(questionId)!;
  }

  getQuestion(questionId: string): Question | undefined {
    const row = this.db.queryOne<any>('SELECT * FROM questions WHERE question_id = ?', [questionId]);
    if (!row) return undefined;
    return {
      questionId: row.question_id,
      content: row.content,
      resolutionCriteria: row.resolution_criteria ?? undefined,
      resolved: row.resolved === 1,
      artifactId: row.artifact_id ?? undefined,
      userId: row.user_id,
      sessionId: row.session_id,
      createdAt: row.created_at,
    };
  }

  resolveQuestion(questionId: string): void {
    this.db.run('UPDATE questions SET resolved = 1 WHERE question_id = ?', [questionId]);
  }

  // === Edges ===

  createEdge(sourceId: string, sourceType: NodeType, targetId: string, targetType: NodeType, relationType: RelationType, weight: number = 1.0): GraphEdge {
    const edgeId = randomUUID();
    this.db.run(
      `INSERT INTO graph_edges (edge_id, source_id, source_type, target_id, target_type, relation_type, weight)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [edgeId, sourceId, sourceType, targetId, targetType, relationType, weight]
    );
    return this.getEdge(edgeId)!;
  }

  getEdge(edgeId: string): GraphEdge | undefined {
    const row = this.db.queryOne<any>('SELECT * FROM graph_edges WHERE edge_id = ?', [edgeId]);
    if (!row) return undefined;
    return {
      edgeId: row.edge_id,
      sourceId: row.source_id,
      sourceType: row.source_type,
      targetId: row.target_id,
      targetType: row.target_type,
      relationType: row.relation_type,
      weight: row.weight,
      createdAt: row.created_at,
    };
  }

  getEdgesFrom(sourceId: string): GraphEdge[] {
    const rows = this.db.query<any>('SELECT * FROM graph_edges WHERE source_id = ?', [sourceId]);
    return rows.map(r => this.getEdge(r.edge_id)!);
  }

  getEdgesTo(targetId: string): GraphEdge[] {
    const rows = this.db.query<any>('SELECT * FROM graph_edges WHERE target_id = ?', [targetId]);
    return rows.map(r => this.getEdge(r.edge_id)!);
  }

  getEdgesByRelation(relationType: RelationType): GraphEdge[] {
    const rows = this.db.query<any>('SELECT * FROM graph_edges WHERE relation_type = ?', [relationType]);
    return rows.map(r => this.getEdge(r.edge_id)!);
  }
}
