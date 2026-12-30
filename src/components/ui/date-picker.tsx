'use client';

import * as React from 'react';
import { format } from 'date-fns';
import { Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';

export function DatePicker({
  value,
  onChange,
  placeholder = 'Select date',
  disabled,
  className,
  ...props
}: {
  value?: Date | null;
  onChange: (date: Date | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Input
          readOnly
          disabled={disabled}
          placeholder={placeholder}
          value={value ? format(value, 'PPP') : ''}
          className={className}
          {...props}
        />
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <CalendarComponent
          mode="single"
          selected={value}
          onSelect={onChange}
          initialFocus
          disabled={disabled}
        />
      </PopoverContent>
    </Popover>
  );
}

export function DateTimePicker({
  value,
  onChange,
  placeholder = 'Select date & time',
  disabled,
  className,
  ...props
}: {
  value?: Date | null;
  onChange: (date: Date | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const [date, setDate] = React.useState<Date | null>(value);
  const [time, setTime] = React.useState<string>('');

  React.useEffect(() => {
    if (value) {
      setDate(value);
      setTime(format(value, 'HH:mm'));
    } else {
      setDate(null);
      setTime('');
    }
  }, [value]);

  const handleDateChange = (newDate: Date | null) => {
    setDate(newDate);
    if (newDate && time) {
      const [hours, minutes] = time.split(':').map(Number);
      const combined = new Date(newDate);
      combined.setHours(hours, minutes);
      onChange(combined);
    } else if (newDate) {
      onChange(newDate);
    } else {
      onChange(null);
    }
  };

  const handleTimeChange = (newTime: string) => {
    setTime(newTime);
    if (date) {
      const [hours, minutes] = newTime.split(':').map(Number);
      const combined = new Date(date);
      combined.setHours(hours, minutes);
      onChange(combined);
    }
  };

  return (
    <div className="flex gap-2" {...props}>
      <Popover>
        <PopoverTrigger asChild>
          <Input
            readOnly
            disabled={disabled}
            placeholder={placeholder}
            value={date ? format(date, 'PPP') : ''}
            className="flex-1"
          />
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <CalendarComponent
            mode="single"
            selected={date}
            onSelect={handleDateChange}
            initialFocus
            disabled={disabled}
          />
        </PopoverContent>
      </Popover>
      <Input
        type="time"
        value={time}
        onChange={(e) => handleTimeChange(e.target.value)}
        disabled={disabled || !date}
        className="w-32"
      />
    </div>
  );
}