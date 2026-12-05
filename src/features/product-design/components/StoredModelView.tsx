"use client";

import { Box } from "lucide-react";
import { useMemo } from "react";

import { MODEL3D_VIEW_LABELS as LABELS } from "@/constants/labels-model3d";
import { PRINT_CONFIG_SCREEN_LABELS } from "@/constants/labels-print-config";
import { Alert } from "@/components/shared/Alert";
import { DetailSection } from "@/components/shared/DetailSection";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { LazyPrintModelView } from "./LazyPrintModelView";
import { defaultsFor } from "./print-defaults";
import { templateOfSource } from "./save-input";
import { useStoredModel } from "./use-stored-model";

import type { PrintConfigDto } from "../types";
import type { StoredGlbLoader } from "./use-stored-model";

/**
 * The view mode's model and print sheets: the stored `.glb` with the stored configuration's own print areas and file
 * rules, so what was saved can still be looked at once the save went through (or on a later visit), not only while a
 * file is being chosen. Rendered only for a configuration that has a file and a model.
 */
export function StoredModelView({
  config,
  loadModel,
}: {
  config: PrintConfigDto;
  loadModel?: StoredGlbLoader;
}) {
  const { phase, retry } = useStoredModel(config, loadModel);
  const derived = useMemo(() => {
    if (!config.model) return null;
    try {
      return templateOfSource({
        source: null,
        stored: config,
        defaults: defaultsFor(config.model.kind, config),
      });
    } catch {
      return null;
    }
  }, [config]);

  return (
    <DetailSection title={PRINT_CONFIG_SCREEN_LABELS.cards.view} icon={Box}>
      {!derived ? (
        <Alert tone="info">
          <span role="status">{LABELS.storedNoView}</span>
        </Alert>
      ) : phase.status === "loading" ? (
        <Skeleton role="status" aria-label={LABELS.storedLoading} className="h-112 w-full" />
      ) : phase.status === "failed" ? (
        <div className="space-y-2">
          <Alert tone="warning">
            <span role="status">{LABELS.storedFailed}</span>
          </Alert>
          <Button type="button" variant="outline" size="sm" onClick={() => void retry()}>
            {LABELS.retry}
          </Button>
        </div>
      ) : (
        <LazyPrintModelView
          key={phase.root.uuid}
          root={phase.root}
          parts={derived.template.printAreas.map((area) => ({ printAreaCode: area.code }))}
          template={derived.template}
          model={derived.model}
          intro={LABELS.storedIntro}
        />
      )}
    </DetailSection>
  );
}
