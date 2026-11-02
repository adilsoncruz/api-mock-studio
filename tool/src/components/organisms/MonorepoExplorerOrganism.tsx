import React, { useState, useEffect, useMemo } from 'react';
import { FolderGit2, Save } from 'lucide-react';
import type { MonorepoFileMeta, MonorepoFilterGroup } from '../../types';
import { CopyButton } from '../atoms/CopyButton';

interface MonorepoExplorerOrganismProps {
  files: MonorepoFileMeta[];
}

const FILTER_GROUPS: Array<{ id: MonorepoFilterGroup; label: string }> = [
  { id: 'ALL', label: 'Todos' },
  { id: 'GO_API', label: 'api/ (Go Engine)' },
  { id: 'KOTLIN_SPRING', label: 'sdks/kotlin-spring/' },
  { id: 'JAVA_SPRING', label: 'sdks/java-spring/' },
  { id: 'GO_SDK', label: 'sdks/go-http/' },
  { id: 'NODE_RESTIFY', label: 'sdks/node-restify/' },
];

export const MonorepoExplorerOrganism: React.FC<MonorepoExplorerOrganismProps> = ({ files }) => {
  const [filterGroup, setFilterGroup] = useState<MonorepoFilterGroup>('ALL');
  const [selectedFilePath, setSelectedFilePath] = useState<string>(
    'api/internal/engine/resolver.go'
  );
  const [fileContent, setFileContent] = useState<string>('');
  const [fileSaving, setFileSaving] = useState<boolean>(false);

  const filteredFiles = useMemo(() => {
    return files.filter((f) => {
      if (filterGroup === 'GO_API') return f.path.startsWith('api/');
      if (filterGroup === 'KOTLIN_SPRING') return f.path.startsWith('sdks/kotlin-spring/');
      if (filterGroup === 'JAVA_SPRING') return f.path.startsWith('sdks/java-spring/');
      if (filterGroup === 'GO_SDK') return f.path.startsWith('sdks/go-http/');
      if (filterGroup === 'NODE_RESTIFY') return f.path.startsWith('sdks/node-restify/');
      return true;
    });
  }, [files, filterGroup]);

  useEffect(() => {
    if (
      filteredFiles.length > 0 &&
      !filteredFiles.some((f) => f.path === selectedFilePath)
    ) {
      setSelectedFilePath(filteredFiles[0].path);
    }
  }, [filteredFiles, selectedFilePath]);

  useEffect(() => {
    if (!selectedFilePath) return;
    fetch(`/api/monorepo/file?path=${encodeURIComponent(selectedFilePath)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.content !== undefined) {
          setFileContent(d.content);
        }
      });
  }, [selectedFilePath]);

  const handleSave = async () => {
    if (!selectedFilePath) return;
    setFileSaving(true);
    try {
      await fetch('/api/monorepo/file', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: selectedFilePath, content: fileContent }),
      });
    } finally {
      setFileSaving(false);
    }
  };

  return (
    <div className="border border-slate-800 rounded-lg bg-slate-900/40 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800 bg-slate-950">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-200">
          <FolderGit2 className="w-4 h-4 text-blue-400" />
          <span>
            5. Código-Fonte dos Módulos na Raiz do Projeto (<code>api/</code> • <code>sdks/</code> •{' '}
            <code>tool/</code>)
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_GROUPS.map((grp) => (
            <button
              key={grp.id}
              type="button"
              onClick={() => setFilterGroup(grp.id)}
              className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors cursor-pointer ${
                filterGroup === grp.id
                  ? 'bg-blue-600/20 border-blue-500/50 text-blue-300 font-semibold'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {grp.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[420px]">
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-950/60 p-3 space-y-1 max-h-[480px] overflow-y-auto">
          {filteredFiles.map((f) => (
            <button
              key={f.path}
              type="button"
              onClick={() => setSelectedFilePath(f.path)}
              className={`w-full text-left px-3 py-2 rounded text-xs font-mono flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                selectedFilePath === f.path
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                  : 'text-slate-300 hover:bg-slate-900 border border-transparent'
              }`}
            >
              <span className="truncate">{f.path}</span>
              <span className="text-[10px] text-slate-500 shrink-0">{f.language}</span>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 flex flex-col bg-slate-950/90">
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800 bg-slate-900/60 text-xs font-mono">
            <span className="text-blue-300 truncate">{selectedFilePath}</span>
            <div className="flex items-center gap-2 shrink-0">
              <CopyButton text={fileContent} />
              <button
                type="button"
                disabled={fileSaving}
                onClick={handleSave}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {fileSaving ? 'Salvando...' : 'Salvar Arquivo'}
              </button>
            </div>
          </div>
          <textarea
            value={fileContent}
            onChange={(e) => setFileContent(e.target.value)}
            spellCheck={false}
            className="w-full flex-1 min-h-[380px] p-4 bg-transparent text-slate-200 font-mono text-xs leading-relaxed focus:outline-none resize-y"
          />
        </div>
      </div>
    </div>
  );
};
