import {catalogue, orbitGroups} from './catalogue.mjs';
import {referenceForOrbit} from './reference-data.mjs';

function element(tag, content, className) {
  const node = document.createElement(tag);
  node.textContent = content;
  if (className) node.className = className;
  return node;
}

const references = document.getElementById('references');
for (const [group, ids] of orbitGroups) {
  const section = element('section', '', 'reference-group');
  const list = element('ul', '');
  section.append(element('h2', group), list);
  const entries = new Map();
  for (const id of ids) {
    const record = referenceForOrbit(id);
    if (!entries.has(record)) entries.set(record, []);
    entries.get(record).push(id);
  }
  for (const [record, entryIds] of entries) {
    const { credit, creditLink, creditSuffix, dataLink, links } = record;
    const item = element('li', '');
    const names = element('div', '');
    for (const id of entryIds) {
      const { label, count } = catalogue[id];
      const name = element('h3', label);
      name.append(element('span', ` · ${count ?? '2–99'}`, 'count'));
      names.append(name);
    }
    const details = element('div', '');
    if (credit) {
      const attribution = element('p', credit);
      if (creditLink) {
        const [label, href] = creditLink;
        const link = element('a', label);
        link.href = href;
        attribution.append(link);
      }
      if (creditSuffix) attribution.append(document.createTextNode(creditSuffix));
      details.append(attribution);
    }
    const multipleReferences = links.length > 1;
    const citations = element('div', '');
    let citationList;
    for (const [label, href, supplement] of links) {
      if (label.note) {
        citations.append(element('p', label.note));
        citationList = undefined;
      }
      if (!citationList) {
        citationList = multipleReferences ? element('ul', '', 'citation-links') : element('p', '');
        citations.append(citationList);
      }
      const citation = element(multipleReferences ? 'li' : 'span', '');
      const link = element('a', '');
      link.href = href;
      citation.append(link);
      if (typeof label === 'string') {
        link.textContent = label;
      } else {
        const { authors, journal, volume, page, year } = label;
        link.append(
          document.createTextNode(`${authors}, ${journal} `),
          element('b', volume),
          document.createTextNode(`, ${page} (${year})`),
        );
        if (label.arxiv) {
          const arxiv = element('a', 'arXiv');
          arxiv.href = label.arxiv;
          citation.append(document.createTextNode(' ['), arxiv, document.createTextNode(']'));
        }
      }
      if (supplement) {
        const supplementLink = element('a', supplement[0]);
        supplementLink.href = supplement[1];
        citation.append(document.createTextNode(' ['), supplementLink, document.createTextNode(']'));
      }
      citationList.append(citation);
    }
    details.append(citations);
    if (dataLink) {
      const data = element('p', '');
      const link = element('a', dataLink[0]);
      link.href = dataLink[1];
      data.append(link);
      details.append(data);
    }
    item.append(names, details);
    list.append(item);
  }
  references.append(section);
}
