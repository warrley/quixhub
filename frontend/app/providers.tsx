'use client';

import type { ReactNode } from 'react';
import { ToastProvider } from '@/components/Toast';
import { ThemeProvider } from '@/lib/theme';
import { CalendarProvider } from '@/lib/calendarStore';
import { IraProvider } from '@/lib/iraStore';
import { FluxogramaProvider } from '@/lib/fluxogramaStore';
import { TrackedDisciplinesProvider } from '@/lib/trackedDisciplinesStore';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <ToastProvider>
        <CalendarProvider>
          <IraProvider>
            <FluxogramaProvider>
              <TrackedDisciplinesProvider>{children}</TrackedDisciplinesProvider>
            </FluxogramaProvider>
          </IraProvider>
        </CalendarProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
