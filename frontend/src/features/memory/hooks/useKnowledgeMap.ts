import { useState } from 'react';
import { useListReturn } from '../../../hooks/useListReturn';
import type { Stage } from '../engine/mastery';

// Keep the reader's position in the catalogue across a passport or records visit.
export function useKnowledgeMap() {
  const list = useListReturn('data-card-id');
  const [stage, chooseStage] = useState<Stage>();
  const [topic, setTopic] = useState('');
  const [query, setQuery] = useState('');
  const [names, showNames] = useState<boolean>();
  const labelled = names ?? Boolean(query.trim() || topic);

  function chooseTopic(value: string) {
    setTopic(value);
    showNames(undefined);
  }

  function search(value: string) {
    setQuery(value);
    showNames(undefined);
  }

  function reset() {
    chooseTopic('');
    search('');
    chooseStage(undefined);
  }

  return {
    list,
    stage,
    topic,
    query,
    labelled,
    chooseStage,
    chooseTopic,
    search,
    showNames,
    reset,
  };
}

export type MapControls = ReturnType<typeof useKnowledgeMap>;
