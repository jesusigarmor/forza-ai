"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card, FormError, Inner, Input, Label, Select } from "@/components/ui/primitives";
import { type ProfileState, updateProfile } from "./actions";

type Initial = {
  name: string;
  units: "metric" | "imperial";
  birthYear: number | null;
  weightKg: number | null;
  heightCm: number | null;
};

export function ProfileForm({ email, initial }: { email: string; initial: Initial }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, {});

  return (
    <Card className="p-[22px]">
      <form action={action} className="flex flex-col gap-[18px]">
        <div className="flex flex-col">
          <span className="text-xs text-muted">{email}</span>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Profile</h1>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="profile-name">Name</Label>
          <Input id="profile-name" name="name" defaultValue={initial.name} required />
        </div>

        <Inner className="grid grid-cols-1 gap-4 p-[18px] sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="profile-units">Units</Label>
            <Select id="profile-units" name="units" defaultValue={initial.units} className="w-full">
              <option value="metric">Metric (km, kg)</option>
              <option value="imperial">Imperial (mi, lb)</option>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="profile-birth-year">Birth year</Label>
            <Input
              id="profile-birth-year"
              name="birthYear"
              inputMode="numeric"
              defaultValue={initial.birthYear ?? ""}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="profile-weight">Weight (kg)</Label>
            <Input id="profile-weight" name="weightKg" inputMode="decimal" defaultValue={initial.weightKg ?? ""} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="profile-height">Height (cm)</Label>
            <Input id="profile-height" name="heightCm" inputMode="decimal" defaultValue={initial.heightCm ?? ""} />
          </div>
        </Inner>

        <FormError>{state.error}</FormError>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save profile"}
          </Button>
          {state.saved && !pending && <span className="text-[13px] text-muted">Saved</span>}
        </div>
      </form>
    </Card>
  );
}
