import { ArrowLeft, Hammer } from 'lucide-react';
import { ButtonLink } from './Button';
import { EmptyState } from './EmptyState';

export function UnderConstruction() {
  return (
    <div className="flex h-full min-h-[60vh] items-center justify-center pt-6">
      <div className="w-full max-w-[460px]">
        <EmptyState
          icon={<Hammer size={26} />}
          title="Em construção para a UFC Quixadá"
          description="Estamos lapidando esta área para entregar a melhor experiência ao campus. Logo ela estará disponível!"
          action={
            <ButtonLink href="/" variant="secondary" size="sm">
              <ArrowLeft size={14} aria-hidden="true" /> Voltar para o início
            </ButtonLink>
          }
        />
      </div>
    </div>
  );
}
