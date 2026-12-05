import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PERSON_ID, PUBLIC_EMAIL, SITE, breadcrumbs, communityId, communityOrganization, eventSchema, personContactPoints, pageUrl, personGraph, webPageNode } from './seo';
import type { EventEdition } from './sanity/v3';

describe('personContactPoints', () => {
  it('points at the invite and contact forms, with a contact type each', () => {
    const points = personContactPoints('https://faziz-dev.com');
    assert.deepEqual(points.map((p) => p.url), ['https://faziz-dev.com/invite', 'https://faziz-dev.com/contact']);
    for (const p of points) {
      assert.equal(p['@type'], 'ContactPoint');
      assert.ok(p.contactType);
    }
  });

  it('gives the public email as a bare address (no link, no phone)', () => {
    for (const p of personContactPoints()) {
      assert.equal(p.email, PUBLIC_EMAIL);
      assert.equal(p.telephone, undefined);
    }
    assert.match(PUBLIC_EMAIL, /^[^:\s]+@[^:\s]+\.[a-z]+$/);
  });
});

describe('communityOrganization', () => {
  it('is its own node with a stable @id, founded by the Person', () => {
    const org = communityOrganization({ name: 'ZurichJS', url: 'https://zurichjs.com', city: 'Zurich' }, 'Faris Aziz');
    assert.equal(org['@type'], 'Organization');
    assert.equal(org['@id'], 'https://farisaziz.com/#org-zurichjs');
    assert.deepEqual(org.founder, { '@id': PERSON_ID });
    assert.deepEqual(org.address, { '@type': 'PostalAddress', addressLocality: 'Zurich' });
    assert.deepEqual(org.contactPoint, { '@type': 'ContactPoint', contactType: 'community enquiries', email: 'faris@zurichjs.com', url: 'https://zurichjs.com' });
  });

  it('leaves out what the CMS does not know', () => {
    const org = communityOrganization({ name: 'Somewhere JS' }, 'Faris Aziz');
    assert.equal(org['@id'], 'https://farisaziz.com/#org-somewhere-js');
    assert.equal(org.address, undefined);
    assert.deepEqual(org.contactPoint, { '@type': 'ContactPoint', contactType: 'community enquiries', email: 'faris@zurichjs.com' });
    assert.equal(org.url, undefined);
  });
});

const FACTS = {
  name: 'Faris Aziz',
  jobTitle: 'Staff Frontend Engineer',
  basedIn: { city: 'Geneva', country: 'Switzerland' },
  description: 'Faris Aziz is a Staff Frontend Engineer.',
  awards: [],
  profiles: ['https://github.com/farisaziz12', undefined, 'https://github.com/farisaziz12', 'https://www.linkedin.com/in/farisaziz12/'],
  community: { name: 'ZurichJS', url: 'https://conf.zurichjs.com/', city: 'Zurich' },
};

describe('personGraph', () => {
  it('uses one Person @id on every page', () => {
    const [person] = personGraph(FACTS);
    assert.equal(person['@id'], 'https://farisaziz.com/#person');
    assert.equal(person.url, SITE);
  });

  it('keeps sameAs to profiles of the person: no organisation sites, no repeats', () => {
    const [person] = personGraph(FACTS);
    assert.deepEqual(person.sameAs, ['https://github.com/farisaziz12', 'https://www.linkedin.com/in/farisaziz12/']);
  });

  it('links the co-founded community both ways by @id', () => {
    const [person, org] = personGraph(FACTS);
    assert.deepEqual(person.affiliation, { '@id': communityId('ZurichJS') });
    assert.equal(org['@id'], communityId('ZurichJS'));
    assert.deepEqual(org.founder, { '@id': PERSON_ID });
    assert.equal(org.url, 'https://conf.zurichjs.com/');
  });

  it('states role and city as given', () => {
    const [person] = personGraph(FACTS);
    assert.equal(person.jobTitle, 'Staff Frontend Engineer');
    assert.deepEqual(person.address, { '@type': 'PostalAddress', addressLocality: 'Geneva', addressCountry: 'Switzerland' });
  });
});

describe('webPageNode', () => {
  const page = { url: `${SITE}/blog/x`, name: 'X | Faris Aziz', description: 'd', image: `${SITE}/og/x.png` };
  it('is a WebPage about the Person, never a second Article', () => {
    const node = webPageNode(page);
    assert.equal(node['@type'], 'WebPage');
    assert.equal(node['@id'], `${SITE}/blog/x#page`);
    assert.deepEqual(node.about, { '@id': PERSON_ID });
    assert.equal(node.headline, undefined);
  });
  it('is the ProfilePage on the entity home', () => {
    const node = webPageNode({ ...page, profilePage: true });
    assert.equal(node['@type'], 'ProfilePage');
    assert.deepEqual(node.mainEntity, { '@id': PERSON_ID });
  });
});

const talkA = { _id: 'a', slug: 'caching', title: 'Caching' };
const talkB = { _id: 'b', slug: 'payments', title: 'Payments' };
const session = (over: Record<string, unknown>) => ({ key: 'k', role: 'speaker', bucket: 'spoke', status: 'delivered', ...over });
const event = (sessions: Record<string, unknown>[]) =>
  ({ _id: 'e', title: 'JSConf 2025', slug: 'jsconf-2025', date: '2025-05-01', location: { city: 'Lisbon', country: 'Portugal' }, url: 'https://jsconf.example', isUpcoming: false, sessions }) as unknown as EventEdition;

describe('pageUrl', () => {
  it('matches the canonical form the site serves: trailing slash', () => {
    assert.equal(pageUrl('/about'), `${SITE}/about/`);
    assert.equal(pageUrl('/about/'), `${SITE}/about/`);
    assert.equal(pageUrl('/'), `${SITE}/`);
  });
  it('is what breadcrumbs link to', () => {
    const list = breadcrumbs([{ name: 'Home', path: '/' }, { name: 'About', path: '/about' }]);
    assert.deepEqual((list.itemListElement as { item: string }[]).map((i) => i.item), [`${SITE}/`, `${SITE}/about/`]);
  });
});

describe('eventSchema', () => {
  it('names every talk given there once, linked to the talk page @id', () => {
    const node = eventSchema(event([session({ talk: talkA }), session({ key: 'k2', talk: talkB }), session({ key: 'k3', talk: talkA })]));
    const works = node.workPerformed as { name: string; exampleOfWork: { '@id': string } }[];
    assert.deepEqual(works.map((w) => w.exampleOfWork['@id']), [`${SITE}/talks/caching/#talk`, `${SITE}/talks/payments/#talk`]);
    assert.deepEqual(works.map((w) => w.name), ['Caching', 'Payments']);
    assert.deepEqual(node.performer, { '@id': PERSON_ID });
  });

  it('uses the billed session title, not the catalogue title', () => {
    const resilient = { _id: 'r', slug: 'building-resilient-uis-with-react', title: 'Building Resilient UIs with React' };
    const node = eventSchema(event([session({ talk: resilient, title: "Designing for Failure: The Senior React Dev's Production Toolkit" })]));
    assert.deepEqual(node.workPerformed, {
      '@type': 'CreativeWork',
      name: "Designing for Failure: The Senior React Dev's Production Toolkit",
      url: `${SITE}/talks/building-resilient-uis-with-react/`,
      exampleOfWork: { '@id': `${SITE}/talks/building-resilient-uis-with-react/#talk` },
    });
  });
});
