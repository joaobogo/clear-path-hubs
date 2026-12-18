import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { usePortalSkin } from "@/components/ui/portal-skin";
import { cn } from "@/lib/utils";
import { mustHaveChoices } from "@/lib/positions/screening-editor";

/**
 * "Must-have it tests" on a screening question (QA round 3, #15): a list to
 * pick from, not the browser's own suggestion box (a native datalist that
 * cut values short). It lists the role's must-haves; a link saved earlier
 * that is no longer on the list still shows, so opening the editor never
 * changes a question nobody touched. Portalled like every menu, so it wears
 * the Radar skin inside the switch-on look.
 */
export function MustHaveCombobox({
  value,
  mustHaves,
  onChange,
  dataField,
  ariaLabel,
  className,
}: {
  value: string;
  mustHaves: readonly string[];
  onChange: (v: string) => void;
  dataField?: string;
  ariaLabel: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const skin = usePortalSkin("menu");
  const options = mustHaveChoices(mustHaves, value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          data-field={dataField}
          className={cn(
            "flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className,
          )}
        >
          <span className={cn("min-w-0 truncate", !value && "text-muted-foreground")} title={value || undefined}>
            {value || "Pick a must-have"}
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={16}
        className={cn("w-[var(--radix-popover-trigger-width)] min-w-[16rem] p-0", skin)}
      >
        <Command>
          <CommandInput placeholder="Find a must-have" />
          <CommandList>
            <CommandEmpty>
              {mustHaves.length === 0 ? "Add must-haves to the role first." : "No must-have matches that."}
            </CommandEmpty>
            <CommandGroup>
              {options.map((m) => (
                <CommandItem
                  key={m}
                  value={m}
                  onSelect={() => {
                    onChange(m);
                    setOpen(false);
                  }}
                >
                  <Check className={cn("h-4 w-4", m === value ? "opacity-100" : "opacity-0")} aria-hidden />
                  <span className="whitespace-normal break-words">{m}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
