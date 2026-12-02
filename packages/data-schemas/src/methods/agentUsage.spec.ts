import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { IAgent } from '~/types';
import { createAgentMethods, type AgentMethods } from './agent';
import { tenantStorage } from '~/config/tenantContext';
import { createModels } from '~/models';

jest.mock('~/config/winston', () => ({
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
}));

const DAY_MS = 24 * 60 * 60 * 1000;

let mongoServer: MongoMemoryServer;
let methods: AgentMethods;
let refreshAgentUsage: AgentMethods['refreshAgentUsage'];
let getListAgentsByAccess: AgentMethods['getListAgentsByAccess'];
let updateAgent: AgentMethods['updateAgent'];
let revertAgentVersion: AgentMethods['revertAgentVersion'];
let getAgent: AgentMethods['getAgent'];
let getAgentVersions: AgentMethods['getAgentVersions'];

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  createModels(mongoose);
  methods = createAgentMethods(mongoose, {
    removeAllPermissions: async () => undefined,
    getActions: async () => [],
    getSoleOwnedResourceIds: async () => [],
    getUserPrincipals: async () => [],
    findAccessibleResources: async () => [],
  });
  refreshAgentUsage = methods.refreshAgentUsage;
  getListAgentsByAccess = methods.getListAgentsByAccess;
  updateAgent = methods.updateAgent;
  revertAgentVersion = methods.revertAgentVersion;
  getAgent = methods.getAgent;
  getAgentVersions = methods.getAgentVersions;
}, 30000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  await mongoose.models.Agent.deleteMany({});
  await mongoose.models.Conversation.deleteMany({});
});

async function makeAgent(name: string, tenantId?: string): Promise<IAgent> {
  const data = {
    id: `agent_${uuidv4().slice(0, 12)}`,
    name,
    provider: 'openai',
    model: 'gpt-4',
    author: new mongoose.Types.ObjectId(),
  };
  if (tenantId == null) {
    return methods.createAgent(data);
  }
  return tenantStorage.run({ tenantId }, () => methods.createAgent(data));
}

async function insertConversation(doc: Record<string, unknown>): Promise<void> {
  const now = new Date();
  await mongoose.models.Conversation.collection.insertOne({
    conversationId: uuidv4(),
    user: new mongoose.Types.ObjectId().toString(),
    createdAt: now,
    updatedAt: now,
    isTemporary: false,
    ...doc,
  });
}

describe('refreshAgentUsage', () => {
  const since = new Date(Date.now() - 30 * DAY_MS);

  it('counts conversations started with the agent and leaves updatedAt unchanged', async () => {
    const tenantId = `tenant-${uuidv4()}`;
    const started = await makeAgent('Started', tenantId);
    const switched = await makeAgent('Switched', tenantId);
    const before = (
      await mongoose.models.Agent.findById(started._id).lean<IAgent & { updatedAt: Date }>()
    )?.updatedAt;

    await insertConversation({
      tenantId,
      initial_agent_id: started.id,
      agent_id: switched.id,
    });
    await insertConversation({
      tenantId,
      initial_agent_id: started.id,
    });
    await insertConversation({
      tenantId,
      initial_agent_id: null,
      agent_id: started.id,
    });
    await insertConversation({
      tenantId,
      initial_agent_id: started.id,
      isTemporary: true,
    });
    await insertConversation({
      tenantId,
      initial_agent_id: started.id,
      subagentThread: { parentConversationId: 'parent' },
    });
    await insertConversation({
      tenantId,
      initial_agent_id: started.id,
      createdAt: new Date(Date.now() - 31 * DAY_MS),
    });
    await insertConversation({
      tenantId: `other-${tenantId}`,
      initial_agent_id: started.id,
    });

    await tenantStorage.run({ tenantId }, () => refreshAgentUsage({ tenantId, since }));

    const fresh = await mongoose.models.Agent.findById(started._id).lean<
      IAgent & { updatedAt: Date }
    >();
    const other = await mongoose.models.Agent.findById(switched._id).lean<IAgent>();
    expect(fresh?.usage30d).toBe(2);
    expect(fresh?.updatedAt?.getTime()).toBe(before?.getTime());
    expect(other?.usage30d).toBe(0);
  });

  it('falls back to agent_id only when the starting agent was never stored', async () => {
    const tenantId = `tenant-${uuidv4()}`;
    const legacy = await makeAgent('Legacy', tenantId);
    await insertConversation({ tenantId, agent_id: legacy.id });

    await tenantStorage.run({ tenantId }, () => refreshAgentUsage({ tenantId, since }));

    const fresh = await mongoose.models.Agent.findById(legacy._id).lean<IAgent>();
    expect(fresh?.usage30d).toBe(1);
  });

  it('zeroes agents whose conversations aged out of the window', async () => {
    const tenantId = `tenant-${uuidv4()}`;
    const quiet = await makeAgent('Quiet', tenantId);
    const otherTenant = `other-${uuidv4()}`;
    const foreign = await makeAgent('Foreign', otherTenant);
    await mongoose.models.Agent.updateOne({ _id: quiet._id }, { $set: { usage30d: 5 } });
    await mongoose.models.Agent.updateOne({ _id: foreign._id }, { $set: { usage30d: 4 } });
    const before = (
      await mongoose.models.Agent.findById(quiet._id).lean<IAgent & { updatedAt: Date }>()
    )?.updatedAt;

    await tenantStorage.run({ tenantId }, () => refreshAgentUsage({ tenantId, since }));

    const fresh = await mongoose.models.Agent.findById(quiet._id).lean<
      IAgent & { updatedAt: Date }
    >();
    const untouched = await mongoose.models.Agent.findById(foreign._id).lean<IAgent>();
    expect(fresh?.usage30d).toBe(0);
    expect(fresh?.updatedAt?.getTime()).toBe(before?.getTime());
    expect(untouched?.usage30d).toBe(4);
  });
});

describe('agent usage versions', () => {
  it('keeps the live count out of snapshots and restores', async () => {
    const agent = await makeAgent('Versioned');
    await mongoose.models.Agent.updateOne(
      { _id: agent._id },
      { $set: { usage30d: 9 } },
      { timestamps: false },
    );

    await updateAgent({ id: agent.id }, { name: 'Renamed' });
    const versions = await getAgentVersions({ id: agent.id });
    expect(
      versions?.every((version) => !Object.prototype.hasOwnProperty.call(version, 'usage30d')),
    ).toBe(true);

    const reverted = await revertAgentVersion({ id: agent.id }, 0);
    expect(reverted.name).toBe('Versioned');
    expect(reverted.usage30d).toBe(9);
    const stored = await getAgent({ id: agent.id });
    expect(stored?.usage30d).toBe(9);
  });
});

describe('getListAgentsByAccess usage sort', () => {
  it('pages by usage and keeps the default list on last updated', async () => {
    const low = await makeAgent('Low');
    const high = await makeAgent('High');
    const none = await makeAgent('None');
    await mongoose.models.Agent.updateOne({ _id: low._id }, { $set: { usage30d: 1 } });
    await mongoose.models.Agent.updateOne({ _id: high._id }, { $set: { usage30d: 5 } });
    const ids = [low._id, high._id, none._id];

    const hidden = await getListAgentsByAccess({ accessibleIds: ids });
    expect(hidden.data[0]).not.toHaveProperty('usage30d');

    const page = await getListAgentsByAccess({
      accessibleIds: ids,
      limit: 2,
      sort: 'usage',
    });
    expect(page.data.map((agent) => agent.id)).toEqual([high.id, low.id]);
    expect(page.data.map((agent) => agent.usage30d)).toEqual([5, 1]);
    expect(page.has_more).toBe(true);

    const next = await getListAgentsByAccess({
      accessibleIds: ids,
      limit: 2,
      sort: 'usage',
      after: page.after,
    });
    expect(next.data.map((agent) => agent.id)).toEqual([none.id]);
    expect(next.data[0].usage30d).toBe(0);
    expect(next.has_more).toBe(false);
  });

  it('ignores a cursor from the other sort', async () => {
    const agent = await makeAgent('Only');
    await mongoose.models.Agent.updateOne({ _id: agent._id }, { $set: { usage30d: 3 } });
    const updatedCursor = Buffer.from(
      JSON.stringify({ updatedAt: new Date().toISOString(), _id: agent._id.toString() }),
    ).toString('base64');

    const page = await getListAgentsByAccess({
      accessibleIds: [agent._id],
      sort: 'usage',
      after: updatedCursor,
    });
    expect(page.data.map((row) => row.id)).toEqual([agent.id]);
  });
});
