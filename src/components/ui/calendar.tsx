'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, addDays, addMonths, subMonths, isSameMonth, isSameDay, isBefore, isAfter } from 'date-fns';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface CalendarProps {
  mode: 'single' | 'range';
  selected?: Date | null;
  fromDate?: Date | null;
  toDate?: Date | null;
  onSelect: (date: Date | null) => void;
  onRangeSelect?: (range: { from: Date; to: Date } | null) => void;
  disabled?: boolean;
  minDate?: Date;
  maxDate?: Date;
  initialFocus?: boolean;
  className?: string;
}

export function Calendar({
  mode,
  selected,
  fromDate,
  toDate,
  onSelect,
  onRangeSelect,
  disabled,
  minDate,
  maxDate,
  initialFocus,
  className,
}: CalendarProps) {
  const [currentMonth, setCurrentMonth] = React.useState(new Date());
  const [hoveredDate, setHoveredDate] = React.useState<Date | null>(null);

  const daysInMonth = React.useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth));
    const end = endOfWeek(endOfMonth(currentMonth));
    const days: Date[] = [];
    let day = start;
    while (day <= end) {
      days.push(day);
      day = addDays(day, 1);
    }
    return days;
  }, [currentMonth]);

  const isDisabled = (date: Date) => {
    if (minDate && isBefore(date, startOfDay(minDate))) return true;
    if (maxDate && isAfter(date, endOfDay(maxDate))) return true;
    return false;
  };

  const isSelected = (date: Date) => {
    if (mode === 'single' && selected) {
      return isSameDay(date, selected);
    }
    if (mode === 'range' && fromDate && toDate) {
      return !isBefore(date, fromDate) && !isAfter(date, toDate);
    }
    if (mode === 'range' && fromDate && !toDate) {
      return isSameDay(date, fromDate);
    }
    return false;
  };

  const isInRange = (date: Date) => {
    if (mode === 'range' && fromDate && toDate) {
      return !isBefore(date, fromDate) && !isAfter(date, toDate);
    }
    if (mode === 'range' && fromDate && !toDate && hoveredDate) {
      const start = fromDate < hoveredDate ? fromDate : hoveredDate;
      const end = fromDate < hoveredDate ? hoveredDate : fromDate;
      return !isBefore(date, start) && !isAfter(date, end);
    }
    return false;
  };

  const handleDayClick = (date: Date) => {
    if (isDisabled(date)) return;
    
    if (mode === 'single') {
      onSelect(date);
    } else if (mode === 'range') {
      if (!fromDate) {
        onSelect(date);
      } else if (!toDate) {
        const range = date < fromDate ? { from: date, to: fromDate } : { from: fromDate, to: date };
        onRangeSelect?.(range);
        onSelect(null);
      } else {
        onSelect(date);
        onRangeSelect?.(null);
      }
    }
  };

  const handleDayHover = (date: Date) => {
    if (mode === 'range' && fromDate && !toDate) {
      setHoveredDate(date);
    }
  };

  const monthName = format(currentMonth, 'MMMM yyyy');

  return (
    <div className={cn('rounded-md border bg-card p-3', className)}>
      <div className="flex items-center justify-between mb-3">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          disabled={disabled}
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="font-medium">{monthName}</span>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          disabled={disabled}
          aria-label="Next month"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-0 text-center text-sm">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
          <div key={day} className="text-muted-foreground font-medium py-1">
            {day}
          </div>
        ))}

        {daysInMonth.map((day) => (
          <Button
            key={day.toISOString()}
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              'h-9 w-9 text-sm rounded-md',
              !isSameMonth(day, currentMonth) && 'text-muted-foreground/50',
              isDisabled(day) && 'text-muted-foreground/30 cursor-not-allowed',
              isSelected(day) && 'bg-primary text-primary-foreground',
              isInRange(day) && !isSelected(day) && 'bg-primary/10',
              (isSelected(day) || isInRange(day)) && 'font-medium'
            )}
            onClick={() => handleDayClick(day)}
            onMouseEnter={() => handleDayHover(day)}
            onMouseLeave={() => setHoveredDate(null)}
            disabled={disabled || isDisabled(day)}
            aria-selected={isSelected(day)}
            aria-label={format(day, 'PPPP')}
          >
            {format(day, 'd')}
          </Button>
        ))}
      </div>
    </div>
  );
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}