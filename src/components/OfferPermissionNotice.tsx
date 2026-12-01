import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Lock } from 'lucide-react';

import { Button } from '@/components/ui/button';
import SupportModal from '@/components/SupportModal';
import { cn } from '@/lib/utils';
import {
  TUTORING_RULE_SHORT,
  type TutoringPermission,
} from '@/lib/tutoring-permission';

interface OfferPermissionNoticeProps {
  permission: TutoringPermission;
  variant?: 'card' | 'inline';
  gradeLevel?: string | null;
  isCoach?: boolean;
}

export default function OfferPermissionNotice({
  permission,
  variant = 'card',
  gradeLevel,
  isCoach,
}: OfferPermissionNoticeProps) {
  const [supportOpen, setSupportOpen] = useState(false);
  const isException = permission.level === 'exception';
  const isUnknown = permission.level === 'unknown';

  const exceptionDescription = [
    `Klassenstufe: ${gradeLevel?.trim() || 'noch nicht eingetragen'}`,
    `Coaching-AG: ${isCoach ? 'ja' : 'nein'}`,
    `Regel: ${TUTORING_RULE_SHORT}`,
    '',
    'Warum ich eine Ausnahme brauche:',
  ].join('\n');

  return (
    <>
      <div
        className={cn(
          'rounded-xl border border-border bg-muted/40',
          variant === 'card' ? 'p-4 sm:p-5' : 'px-3 py-2.5',
        )}
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-card text-muted-foreground">
            {isException ? <Award size={18} aria-hidden /> : <Lock size={18} aria-hidden />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">{permission.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {permission.description}
            </p>

            {!isException && !isUnknown && variant === 'card' && (
              <p className="mt-2 text-xs font-medium text-foreground/70">
                {TUTORING_RULE_SHORT}
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              {isUnknown ? (
                <Link
                  to="/profile"
                  className="inline-flex min-h-9 items-center rounded-full border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
                >
                  Profil ergänzen
                </Link>
              ) : !isException ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-9 px-3 text-xs"
                  onClick={() => setSupportOpen(true)}
                >
                  <Award size={14} aria-hidden />
                  Ausnahme anfragen
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <SupportModal
        isOpen={supportOpen}
        onClose={() => setSupportOpen(false)}
        initialType="exception"
        initialView="form"
        initialTitle="Ausnahme für Nachhilfe-Angebot"
        initialDescription={exceptionDescription}
      />
    </>
  );
}
