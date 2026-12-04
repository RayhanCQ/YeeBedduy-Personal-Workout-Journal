import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, configured, supabase } from "./src/api";
import { palettes } from "./src/theme";

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TABS = [
  ["home", "⌂", "Home"],
  ["log", "+", "Log"],
  ["library", "▤", "Library"],
  ["progress", "◔", "Progress"],
  ["history", "◷", "History"],
];
const types = ["Strength", "Cardio", "Flexibility", "Sports", "Other"];
const exerciseCategories = ["Strength", "Cardio", "Mobility", "Other"];
const movementTypes = ["Compound", "Isolation", "Isometric", "Not Applicable"];
const formatDuration = (seconds = 0) =>
  `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
const formatDate = (date) =>
  new Date(date).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
const splitList = (value) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

function useLoad(load, deps = []) {
  const [state, setState] = useState({
    loading: true,
    data: null,
    error: null,
  });
  const refresh = useCallback(async () => {
    setState((previous) => ({ ...previous, loading: true, error: null }));
    try {
      setState({ loading: false, data: await load(), error: null });
    } catch (error) {
      setState({ loading: false, data: null, error: error.message });
    }
  }, deps);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return { ...state, refresh };
}

function Button({
  children,
  onPress,
  tone = "accent",
  disabled = false,
  small = false,
  theme,
}) {
  const backgroundColor =
    tone === "plain"
      ? theme.primary
      : tone === "danger"
        ? theme.danger
        : tone === "secondary"
          ? theme.secondaryStrong
          : theme.accent;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor, opacity: disabled ? 0.5 : 1 },
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          small && styles.buttonTextSmall,
          { color: tone === "plain" ? theme.textPrimary : "#fff" },
        ]}
      >
        {children}
      </Text>
    </Pressable>
  );
}
function Card({ children, theme, style }) {
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}
function Field({
  label,
  value,
  onChangeText,
  placeholder,
  theme,
  keyboardType = "default",
  multiline = false,
}) {
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.textSecondary }]}>
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.textSecondary}
        keyboardType={keyboardType}
        multiline={multiline}
        style={[
          styles.input,
          multiline && styles.textarea,
          {
            color: theme.textPrimary,
            borderColor: theme.border,
            backgroundColor: theme.background,
          },
        ]}
      />
    </View>
  );
}
function Page({ title, subtitle, children, theme, onProfile }) {
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {onProfile && (
          <Pressable
            accessibilityLabel="Open profile"
            onPress={onProfile}
            style={[styles.avatar, { backgroundColor: theme.secondary }]}
          >
            <Text style={{ color: theme.textPrimary, fontWeight: "800" }}>
              RB
            </Text>
          </Pressable>
        )}
      </View>
      {children}
    </SafeAreaView>
  );
}
function LoadState({ loading, error, empty, onRetry, theme, children }) {
  if (loading)
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.accent} />
        <Text style={[styles.muted, { color: theme.textSecondary }]}>
          Loading your journal…
        </Text>
      </View>
    );
  if (error)
    return (
      <View style={styles.center}>
        <Text style={[styles.error, { color: theme.danger }]}>{error}</Text>
        <Button theme={theme} tone="plain" small onPress={onRetry}>
          Try again
        </Button>
      </View>
    );
  const isEmpty =
    !children ||
    (Array.isArray(children.props?.data) && children.props.data.length === 0);
  if (empty && isEmpty)
    return (
      <View style={styles.center}>
        <Text style={[styles.muted, { color: theme.textSecondary }]}>
          {empty}
        </Text>
      </View>
    );
  return children;
}
function Chips({ options, selected, onSelect, theme }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips}
    >
      {options.map((item) => (
        <Pressable
          key={item}
          onPress={() => onSelect(item)}
          style={[
            styles.chip,
            {
              borderColor: theme.border,
              backgroundColor:
                selected === item ? theme.secondary : theme.surface,
            },
          ]}
        >
          <Text style={{ color: theme.textPrimary }}>{item}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Dashboard({
  theme,
  onProfile,
  onNewWorkout,
  onOpenWorkout,
  reloadKey,
}) {
  const { data, ...load } = useLoad(() => api.get("/dashboard"), [reloadKey]);
  return (
    <Page
      title="Hey, buddy"
      subtitle={new Date().toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      })}
      theme={theme}
      onProfile={onProfile}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <LoadState {...load} theme={theme} empty={null}>
          {data && (
            <>
              <Card theme={theme}>
                <View style={styles.rowBetween}>
                  <View>
                    <Text
                      style={[styles.overline, { color: theme.textSecondary }]}
                    >
                      THIS WEEK
                    </Text>
                    <Text
                      style={[styles.bigNumber, { color: theme.textPrimary }]}
                    >
                      {data.completed_workouts}{" "}
                      <Text style={styles.unit}>workouts</Text>
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.goalBadge,
                      { backgroundColor: theme.primary },
                    ]}
                  >
                    <Text style={{ color: theme.textPrimary }}>
                      {data.completed_workouts}/{data.weekly_goal} goal
                    </Text>
                  </View>
                </View>
                <View style={styles.week}>
                  {WEEK.map((day) => {
                    const active = data.active_days?.includes(day);
                    return (
                      <View key={day} style={styles.day}>
                        <View
                          style={[
                            styles.dayCircle,
                            {
                              backgroundColor: active
                                ? theme.accent
                                : theme.primary,
                            },
                          ]}
                        >
                          <Text>{active ? "🔥" : "·"}</Text>
                        </View>
                        <Text
                          style={[
                            styles.dayLabel,
                            { color: theme.textSecondary },
                          ]}
                        >
                          {day}
                        </Text>
                      </View>
                    );
                  })}
                </View>
                <View
                  style={[
                    styles.progressTrack,
                    { backgroundColor: theme.primary },
                  ]}
                >
                  <View
                    style={[
                      styles.progressFill,
                      {
                        backgroundColor: theme.accent,
                        width: `${Math.min(100, data.weekly_goal ? (data.completed_workouts / data.weekly_goal) * 100 : 0)}%`,
                      },
                    ]}
                  />
                </View>
              </Card>
              <View style={styles.stats}>
                <Card theme={theme} style={styles.statCard}>
                  <Text
                    style={[styles.overline, { color: theme.textSecondary }]}
                  >
                    DURATION
                  </Text>
                  <Text
                    style={[styles.statValue, { color: theme.textPrimary }]}
                  >
                    {formatDuration(data.total_duration_seconds)}
                  </Text>
                </Card>
                <Card theme={theme} style={styles.statCard}>
                  <Text
                    style={[styles.overline, { color: theme.textSecondary }]}
                  >
                    STREAK
                  </Text>
                  <Text
                    style={[styles.statValue, { color: theme.textPrimary }]}
                  >
                    {data.streak || 0} days
                  </Text>
                </Card>
              </View>
              <Card theme={theme}>
                <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                  Last workout
                </Text>
                {data.last_workout ? (
                  <Pressable
                    onPress={() => onOpenWorkout(data.last_workout.id)}
                  >
                    <Text
                      style={[styles.itemTitle, { color: theme.textPrimary }]}
                    >
                      {data.last_workout.title}
                    </Text>
                    <Text
                      style={[styles.muted, { color: theme.textSecondary }]}
                    >
                      {formatDate(data.last_workout.started_at)} ·{" "}
                      {formatDuration(data.last_workout.duration_seconds)}
                    </Text>
                  </Pressable>
                ) : (
                  <Text style={[styles.muted, { color: theme.textSecondary }]}>
                    No workouts this week. Start your first session!
                  </Text>
                )}
              </Card>
              <Button theme={theme} onPress={onNewWorkout}>
                Start a new workout
              </Button>
            </>
          )}
        </LoadState>
      </ScrollView>
    </Page>
  );
}

function ExercisePicker({ visible, onClose, onPick, theme }) {
  const [query, setQuery] = useState("");
  const { data = [], ...load } = useLoad(
    () => api.get(`/exercises?search=${encodeURIComponent(query)}`),
    [query],
  );
  return (
    <Modal visible={visible} animationType="slide">
      <SafeAreaView
        style={[styles.safe, { backgroundColor: theme.background }]}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Pick an exercise
          </Text>
          <Button theme={theme} tone="plain" small onPress={onClose}>
            Close
          </Button>
        </View>
        <View style={styles.modalContent}>
          <Field
            label="Search library"
            value={query}
            onChangeText={setQuery}
            placeholder="e.g. Bench press"
            theme={theme}
          />
          <LoadState
            {...load}
            theme={theme}
            empty="No exercises found. Try another search."
          >
            <FlatList
              data={data}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    onPick(item);
                    onClose();
                  }}
                  style={[styles.listItem, { borderBottomColor: theme.border }]}
                >
                  <View>
                    <Text
                      style={[styles.itemTitle, { color: theme.textPrimary }]}
                    >
                      {item.name}
                    </Text>
                    <Text
                      style={[styles.muted, { color: theme.textSecondary }]}
                    >
                      {item.primary_muscle} · {item.movement_type}
                    </Text>
                  </View>
                  <Text style={{ color: theme.accent, fontSize: 24 }}>+</Text>
                </Pressable>
              )}
            />
          </LoadState>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
function SetRow({ set, onChange, onRemove, theme, isometric }) {
  return (
    <View style={[styles.setRow, { borderColor: theme.border }]}>
      <Text style={{ color: theme.textPrimary, width: 22 }}>
        {set.set_number}
      </Text>
      <TextInput
        accessibilityLabel="Reps"
        value={String(set.reps ?? "")}
        onChangeText={(value) => onChange("reps", value)}
        keyboardType="numeric"
        placeholder={isometric ? "—" : "Reps"}
        placeholderTextColor={theme.textSecondary}
        style={[
          styles.setInput,
          { color: theme.textPrimary, borderColor: theme.border },
        ]}
        editable={!isometric}
      />
      <TextInput
        accessibilityLabel="Weight in kg"
        value={String(set.weight_kg ?? "")}
        onChangeText={(value) => onChange("weight_kg", value)}
        keyboardType="decimal-pad"
        placeholder="kg"
        placeholderTextColor={theme.textSecondary}
        style={[
          styles.setInput,
          { color: theme.textPrimary, borderColor: theme.border },
        ]}
      />
      <TextInput
        accessibilityLabel="Set duration in seconds"
        value={String(set.duration_seconds ?? "")}
        onChangeText={(value) => onChange("duration_seconds", value)}
        keyboardType="numeric"
        placeholder="sec"
        placeholderTextColor={theme.textSecondary}
        style={[
          styles.setInput,
          { color: theme.textPrimary, borderColor: theme.border },
        ]}
      />
      <Pressable accessibilityLabel="Delete set" onPress={onRemove}>
        <Text style={{ color: theme.danger, fontSize: 20 }}>×</Text>
      </Pressable>
    </View>
  );
}
function WorkoutLog({
  theme,
  onProfile,
  onSaved,
  initialWorkout,
  initialExercise,
  clearInitial,
  clearInitialExercise,
}) {
  const blank = () => ({
    title: "",
    workout_type: "Strength",
    notes: "",
    duration: "",
    exercises: [],
  });
  const [form, setForm] = useState(blank);
  const [picker, setPicker] = useState(false);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (initialWorkout) {
      setForm({
        title: initialWorkout.title,
        workout_type: initialWorkout.workout_type,
        notes: initialWorkout.notes || "",
        duration: String(initialWorkout.duration_seconds || ""),
        exercises: (initialWorkout.exercises || []).map((exercise) => ({
          ...exercise,
          sets: exercise.sets || [],
        })),
      });
      setElapsed(initialWorkout.duration_seconds || 0);
    }
  }, [initialWorkout]);
  useEffect(() => {
    if (initialExercise) {
      addExercise(initialExercise);
      clearInitialExercise?.();
    }
  }, [initialExercise]);
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setElapsed((seconds) => seconds + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);
  const updateExercise = (index, next) =>
    setForm((current) => ({
      ...current,
      exercises: current.exercises.map((exercise, i) =>
        i === index ? next(exercise) : exercise,
      ),
    }));
  const addExercise = (exercise) =>
    setForm((current) => ({
      ...current,
      exercises: [
        ...current.exercises,
        {
          exercise_id: exercise.id,
          exercise_name: exercise.name,
          isometric: exercise.movement_type === "Isometric",
          sets: [
            { set_number: 1, reps: "", weight_kg: "", duration_seconds: "" },
          ],
        },
      ],
    }));
  const save = async (status) => {
    if (!form.title.trim())
      return Alert.alert(
        "Workout name required",
        "Give this session a name before saving.",
      );
    const duration = Number(form.duration || elapsed);
    if (status === "completed" && duration < 1)
      return Alert.alert(
        "Duration required",
        "Start the timer or enter a duration before completing this workout.",
      );
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        workout_type: form.workout_type,
        notes: form.notes,
        status,
        duration_seconds: duration,
        started_at: initialWorkout?.started_at || new Date().toISOString(),
        ended_at: status === "completed" ? new Date().toISOString() : null,
        exercises: form.exercises.map((exercise, index) => ({
          exercise_id: exercise.exercise_id,
          exercise_name: exercise.exercise_name,
          exercise_order: index + 1,
          sets: exercise.sets.map((set, setIndex) => ({
            set_number: setIndex + 1,
            reps: set.reps === "" ? null : Number(set.reps),
            weight_kg: set.weight_kg === "" ? null : Number(set.weight_kg),
            duration_seconds:
              set.duration_seconds === "" ? null : Number(set.duration_seconds),
          })),
        })),
      };
      if (initialWorkout?.id)
        await api.patch(`/workouts/${initialWorkout.id}`, payload);
      else await api.post("/workouts", payload);
      setForm(blank());
      setElapsed(0);
      setRunning(false);
      clearInitial?.();
      onSaved();
      Alert.alert(
        "Saved",
        status === "completed"
          ? "Workout completed."
          : "Workout saved as a draft.",
      );
    } catch (error) {
      Alert.alert("Could not save", error.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Page
      title={initialWorkout ? "Edit workout" : "Workout log"}
      subtitle={
        running
          ? `Timer running · ${formatDuration(elapsed)}`
          : `Session time · ${formatDuration(elapsed)}`
      }
      theme={theme}
      onProfile={onProfile}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <Card theme={theme}>
          <Field
            label="Workout name"
            value={form.title}
            onChangeText={(title) => setForm({ ...form, title })}
            placeholder="Early morning shoulders"
            theme={theme}
          />
          <Text style={[styles.label, { color: theme.textSecondary }]}>
            Activity type
          </Text>
          <Chips
            options={types}
            selected={form.workout_type}
            onSelect={(workout_type) => setForm({ ...form, workout_type })}
            theme={theme}
          />
          <View style={styles.timerRow}>
            <Text style={[styles.timer, { color: theme.textPrimary }]}>
              {formatDuration(elapsed)}
            </Text>
            <Button
              theme={theme}
              small
              tone={running ? "plain" : "secondary"}
              onPress={() => setRunning(!running)}
            >
              {running ? "Pause" : elapsed ? "Resume" : "Start"}
            </Button>
          </View>
          <Field
            label="Manual duration (seconds)"
            value={form.duration}
            onChangeText={(duration) => setForm({ ...form, duration })}
            placeholder="Optional when timer is used"
            theme={theme}
            keyboardType="numeric"
          />
        </Card>
        <View style={styles.sectionHead}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Exercises
          </Text>
          <Button
            theme={theme}
            small
            tone="secondary"
            onPress={() => setPicker(true)}
          >
            Add exercise
          </Button>
        </View>
        {form.exercises.map((exercise, exerciseIndex) => (
          <Card
            key={`${exercise.exercise_name}-${exerciseIndex}`}
            theme={theme}
          >
            <View style={styles.rowBetween}>
              <View>
                <Text style={[styles.itemTitle, { color: theme.textPrimary }]}>
                  {exercise.exercise_name}
                </Text>
                <Text style={[styles.muted, { color: theme.textSecondary }]}>
                  {exercise.isometric
                    ? "Isometric — use seconds"
                    : "Sets — reps × kg"}
                </Text>
              </View>
              <Pressable
                accessibilityLabel="Remove exercise"
                onPress={() =>
                  setForm({
                    ...form,
                    exercises: form.exercises.filter(
                      (_, i) => i !== exerciseIndex,
                    ),
                  })
                }
              >
                <Text style={{ color: theme.danger, fontSize: 22 }}>×</Text>
              </Pressable>
            </View>
            <View style={styles.setHeaders}>
              <Text
                style={[
                  styles.muted,
                  { color: theme.textSecondary, width: 22 },
                ]}
              >
                #
              </Text>
              <Text
                style={[
                  styles.muted,
                  { color: theme.textSecondary, width: 54 },
                ]}
              >
                Reps
              </Text>
              <Text
                style={[
                  styles.muted,
                  { color: theme.textSecondary, width: 54 },
                ]}
              >
                kg
              </Text>
              <Text
                style={[
                  styles.muted,
                  { color: theme.textSecondary, width: 54 },
                ]}
              >
                sec
              </Text>
            </View>
            {exercise.sets.map((set, setIndex) => (
              <SetRow
                key={setIndex}
                set={set}
                isometric={exercise.isometric}
                theme={theme}
                onChange={(field, value) =>
                  updateExercise(exerciseIndex, (current) => ({
                    ...current,
                    sets: current.sets.map((item, i) =>
                      i === setIndex ? { ...item, [field]: value } : item,
                    ),
                  }))
                }
                onRemove={() =>
                  updateExercise(exerciseIndex, (current) => ({
                    ...current,
                    sets: current.sets.filter((_, i) => i !== setIndex),
                  }))
                }
              />
            ))}
            <Button
              theme={theme}
              small
              tone="plain"
              onPress={() =>
                updateExercise(exerciseIndex, (current) => ({
                  ...current,
                  sets: [
                    ...current.sets,
                    {
                      set_number: current.sets.length + 1,
                      reps: "",
                      weight_kg: "",
                      duration_seconds: "",
                    },
                  ],
                }))
              }
            >
              Add set
            </Button>
          </Card>
        ))}
        {!form.exercises.length && (
          <Card theme={theme}>
            <Text style={[styles.muted, { color: theme.textSecondary }]}>
              Add exercises from your library, or save a cardio session without
              any sets.
            </Text>
          </Card>
        )}
        <Card theme={theme}>
          <Field
            label="Personal notes"
            value={form.notes}
            onChangeText={(notes) => setForm({ ...form, notes })}
            placeholder="How did it feel?"
            theme={theme}
            multiline
          />
        </Card>
        <View style={styles.buttonRow}>
          <View style={styles.half}>
            <Button
              theme={theme}
              tone="plain"
              disabled={saving}
              onPress={() => save("in_progress")}
            >
              Save draft
            </Button>
          </View>
          <View style={styles.half}>
            <Button
              theme={theme}
              disabled={saving}
              onPress={() => save("completed")}
            >
              {saving ? "Saving…" : "Finish workout"}
            </Button>
          </View>
        </View>
      </ScrollView>
      <ExercisePicker
        visible={picker}
        onClose={() => setPicker(false)}
        onPick={addExercise}
        theme={theme}
      />
    </Page>
  );
}

function ExerciseEditor({ exercise, onClose, onSaved, theme }) {
  const [form, setForm] = useState({
    name: exercise?.name || "",
    category: exercise?.category || "Strength",
    movement_type: exercise?.movement_type || "Compound",
    primary_muscle: exercise?.primary_muscle || "",
    secondary_muscles: exercise?.secondary_muscles?.join(", ") || "",
    equipment: exercise?.equipment?.join(", ") || "",
    instructions: exercise?.instructions || "",
  });
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!form.name.trim())
      return Alert.alert("Exercise name required", "Give the exercise a name.");
    setSaving(true);
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        primary_muscle: form.primary_muscle.trim() || null,
        secondary_muscles: splitList(form.secondary_muscles),
        equipment: splitList(form.equipment),
        instructions: form.instructions.trim(),
      };
      const saved = exercise
        ? await api.patch(`/exercises/${exercise.id}`, payload)
        : await api.post("/exercises", payload);
      await onSaved(saved);
    } catch (error) {
      Alert.alert("Could not save exercise", error.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView
        style={[styles.safe, { backgroundColor: theme.background }]}
      >
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                {exercise ? "Edit exercise" : "New exercise"}
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                Save a movement just for your library
              </Text>
            </View>
            <Button theme={theme} tone="plain" small onPress={onClose}>
              Cancel
            </Button>
          </View>
          <Card theme={theme}>
            <Field
              label="Exercise name"
              value={form.name}
              onChangeText={(name) => setForm({ ...form, name })}
              placeholder="e.g. Cable front raise"
              theme={theme}
            />
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Category
            </Text>
            <Chips
              options={exerciseCategories}
              selected={form.category}
              onSelect={(category) => setForm({ ...form, category })}
              theme={theme}
            />
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Movement type
            </Text>
            <Chips
              options={movementTypes}
              selected={form.movement_type}
              onSelect={(movement_type) => setForm({ ...form, movement_type })}
              theme={theme}
            />
            <Field
              label="Primary muscle"
              value={form.primary_muscle}
              onChangeText={(primary_muscle) =>
                setForm({ ...form, primary_muscle })
              }
              placeholder="e.g. Shoulders"
              theme={theme}
            />
            <Field
              label="Secondary muscles"
              value={form.secondary_muscles}
              onChangeText={(secondary_muscles) =>
                setForm({ ...form, secondary_muscles })
              }
              placeholder="Comma separated, e.g. Triceps, Chest"
              theme={theme}
            />
            <Field
              label="Equipment"
              value={form.equipment}
              onChangeText={(equipment) => setForm({ ...form, equipment })}
              placeholder="Comma separated, e.g. Dumbbells"
              theme={theme}
            />
            <Field
              label="Instructions"
              value={form.instructions}
              onChangeText={(instructions) =>
                setForm({ ...form, instructions })
              }
              placeholder="How to perform the movement"
              theme={theme}
              multiline
            />
          </Card>
          <Button theme={theme} disabled={saving} onPress={save}>
            {saving ? "Saving..." : exercise ? "Save changes" : "Add exercise"}
          </Button>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function Library({ theme, onProfile, onAdd }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [editor, setEditor] = useState(null);
  const { data = [], ...load } = useLoad(
    () => api.get(`/exercises?search=${encodeURIComponent(query)}`),
    [query],
  );
  const saveExercise = async (exercise) => {
    await load.refresh();
    setEditor(null);
    setSelected(exercise);
  };
  const deleteExercise = () =>
    Alert.alert(
      "Delete exercise?",
      `Delete ${selected.name}? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await api.delete(`/exercises/${selected.id}`);
              setSelected(null);
              load.refresh();
            } catch (error) {
              Alert.alert("Could not delete exercise", error.message);
            }
          },
        },
      ],
    );
  return (
    <Page
      title="Exercise library"
      subtitle="Find movements for your next session"
      theme={theme}
      onProfile={onProfile}
    >
      <View style={styles.content}>
        <View style={styles.rowBetween}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Exercises
          </Text>
          <Button
            theme={theme}
            tone="secondary"
            small
            onPress={() => setEditor("new")}
          >
            Add exercise
          </Button>
        </View>
        <Field
          label="Search exercises"
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name"
          theme={theme}
        />
        <LoadState
          {...load}
          theme={theme}
          empty="No exercises found. Try another search."
        >
          <FlatList
            data={data}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ paddingBottom: 160 }}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => setSelected(item)}
                style={[styles.listItem, { borderBottomColor: theme.border }]}
              >
                <View>
                  <Text
                    style={[styles.itemTitle, { color: theme.textPrimary }]}
                  >
                    {item.name}
                  </Text>
                  <Text style={[styles.muted, { color: theme.textSecondary }]}>
                    {item.primary_muscle} · {item.movement_type}
                  </Text>
                </View>
                <Text style={{ color: theme.textSecondary }}>›</Text>
              </Pressable>
            )}
          />
        </LoadState>
      </View>
      <Modal
        visible={Boolean(selected)}
        animationType="slide"
        onRequestClose={() => setSelected(null)}
      >
        <SafeAreaView
          style={[styles.safe, { backgroundColor: theme.background }]}
        >
          {selected && (
            <ScrollView contentContainerStyle={styles.content}>
              <View style={styles.header}>
                <Text style={[styles.title, { color: theme.textPrimary }]}>
                  Exercise detail
                </Text>
                <Button
                  theme={theme}
                  tone="plain"
                  small
                  onPress={() => setSelected(null)}
                >
                  Close
                </Button>
              </View>
              <Card theme={theme}>
                <Text style={[styles.title, { color: theme.textPrimary }]}>
                  {selected.name}
                </Text>
                <Text style={[styles.muted, { color: theme.textSecondary }]}>
                  {selected.category} · {selected.movement_type}
                </Text>
                <Text
                  style={[styles.detailLabel, { color: theme.textSecondary }]}
                >
                  PRIMARY MUSCLE
                </Text>
                <Text
                  style={[styles.detailValue, { color: theme.textPrimary }]}
                >
                  {selected.primary_muscle || "—"}
                </Text>
                <Text
                  style={[styles.detailLabel, { color: theme.textSecondary }]}
                >
                  SECONDARY MUSCLES
                </Text>
                <Text
                  style={[styles.detailValue, { color: theme.textPrimary }]}
                >
                  {selected.secondary_muscles?.join(", ") || "—"}
                </Text>
                <Text
                  style={[styles.detailLabel, { color: theme.textSecondary }]}
                >
                  EQUIPMENT
                </Text>
                <Text
                  style={[styles.detailValue, { color: theme.textPrimary }]}
                >
                  {selected.equipment?.join(", ") || "Bodyweight"}
                </Text>
                <Text
                  style={[styles.detailLabel, { color: theme.textSecondary }]}
                >
                  INSTRUCTIONS
                </Text>
                <Text
                  style={[styles.detailValue, { color: theme.textPrimary }]}
                >
                  {selected.instructions}
                </Text>
              </Card>
              <Button
                theme={theme}
                onPress={() => {
                  onAdd(selected);
                  setSelected(null);
                }}
              >
                Add to workout
              </Button>
              {selected.is_custom && (
                <View style={styles.buttonRow}>
                  <View style={styles.half}>
                    <Button
                      theme={theme}
                      tone="plain"
                      onPress={() => setEditor(selected)}
                    >
                      Edit
                    </Button>
                  </View>
                  <View style={styles.half}>
                    <Button
                      theme={theme}
                      tone="danger"
                      onPress={deleteExercise}
                    >
                      Delete
                    </Button>
                  </View>
                </View>
              )}
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
      {editor && (
        <ExerciseEditor
          key={editor === "new" ? "new" : editor.id}
          exercise={editor === "new" ? null : editor}
          theme={theme}
          onClose={() => setEditor(null)}
          onSaved={saveExercise}
        />
      )}
    </Page>
  );
}

function Progress({ theme, onProfile, reloadKey }) {
  const { data, ...load } = useLoad(
    () => api.get("/progress/summary?range=30"),
    [reloadKey],
  );
  const [weight, setWeight] = useState("");
  const [adding, setAdding] = useState(false);
  const addWeight = async () => {
    if (!Number(weight) || Number(weight) <= 0)
      return Alert.alert(
        "Enter a valid weight",
        "Weight must be greater than zero.",
      );
    setAdding(true);
    try {
      await api.post("/body-weight", {
        weight_kg: Number(weight),
        measured_at: new Date().toISOString(),
      });
      setWeight("");
      load.refresh();
    } catch (error) {
      Alert.alert("Could not save", error.message);
    } finally {
      setAdding(false);
    }
  };
  return (
    <Page
      title="Progress"
      subtitle="Your training, in motion"
      theme={theme}
      onProfile={onProfile}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <LoadState
          {...load}
          theme={theme}
          empty="Your progress will appear here as you log workouts."
        >
          {data && (
            <>
              <Card theme={theme}>
                <View style={styles.rowBetween}>
                  <View>
                    <Text
                      style={[styles.cardTitle, { color: theme.textPrimary }]}
                    >
                      Body weight
                    </Text>
                    <Text
                      style={[styles.muted, { color: theme.textSecondary }]}
                    >
                      {data.body_weights?.length
                        ? "Recent measurements"
                        : "Add your first measurement"}
                    </Text>
                  </View>
                  <Text style={[styles.statValue, { color: theme.accent }]}>
                    {data.body_weights?.at(-1)?.weight_kg || "—"}
                    {data.body_weights?.length ? " kg" : ""}
                  </Text>
                </View>
                <View
                  style={[styles.chart, { borderBottomColor: theme.border }]}
                >
                  {data.body_weights?.length ? (
                    data.body_weights.map((item) => (
                      <View
                        key={item.id}
                        style={[
                          styles.chartBar,
                          {
                            height: Math.max(
                              12,
                              Math.min(90, Number(item.weight_kg)),
                            ),
                            backgroundColor: theme.secondaryStrong,
                          },
                        ]}
                      />
                    ))
                  ) : (
                    <Text
                      style={[styles.muted, { color: theme.textSecondary }]}
                    >
                      No weight data yet.
                    </Text>
                  )}
                </View>
                <View style={styles.inlineForm}>
                  <TextInput
                    accessibilityLabel="Body weight in kg"
                    value={weight}
                    onChangeText={setWeight}
                    placeholder="kg"
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="decimal-pad"
                    style={[
                      styles.inlineInput,
                      { color: theme.textPrimary, borderColor: theme.border },
                    ]}
                  />
                  <Button
                    theme={theme}
                    small
                    disabled={adding}
                    onPress={addWeight}
                  >
                    Add
                  </Button>
                </View>
              </Card>
              <View style={styles.stats}>
                <Card theme={theme} style={styles.statCard}>
                  <Text
                    style={[styles.overline, { color: theme.textSecondary }]}
                  >
                    TOTAL VOLUME
                  </Text>
                  <Text
                    style={[styles.statValue, { color: theme.textPrimary }]}
                  >
                    {Math.round(data.total_volume || 0).toLocaleString()} kg
                  </Text>
                </Card>
                <Card theme={theme} style={styles.statCard}>
                  <Text
                    style={[styles.overline, { color: theme.textSecondary }]}
                  >
                    COMPLETED
                  </Text>
                  <Text
                    style={[styles.statValue, { color: theme.textPrimary }]}
                  >
                    {data.frequency_total || 0} sessions
                  </Text>
                </Card>
              </View>
              <Card theme={theme}>
                <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                  Workout frequency
                </Text>
                <View style={styles.heatmap}>
                  {Array.from({ length: 28 }, (_, index) => {
                    const count = data.frequency?.[index] || 0;
                    return (
                      <View
                        key={index}
                        style={[
                          styles.heatCell,
                          {
                            backgroundColor: count
                              ? theme.accent
                              : theme.primary,
                            opacity: count > 1 ? 1 : count ? 0.65 : 1,
                          },
                        ]}
                      />
                    );
                  })}
                </View>
                <Text style={[styles.muted, { color: theme.textSecondary }]}>
                  Last 28 days · darker means more completed sessions
                </Text>
              </Card>
              <Card theme={theme}>
                <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                  Personal records
                </Text>
                {data.personal_records?.length ? (
                  data.personal_records.map((record) => (
                    <View key={record.exercise_name} style={styles.record}>
                      <Text
                        style={[styles.itemTitle, { color: theme.textPrimary }]}
                      >
                        {record.exercise_name}
                      </Text>
                      <Text style={{ color: theme.accent, fontWeight: "800" }}>
                        {record.max_weight_kg} kg
                      </Text>
                    </View>
                  ))
                ) : (
                  <Text style={[styles.muted, { color: theme.textSecondary }]}>
                    Complete weighted sets to earn your first PR.
                  </Text>
                )}
              </Card>
            </>
          )}
        </LoadState>
      </ScrollView>
    </Page>
  );
}

function History({ theme, onProfile, onEdit, onChanged, reloadKey }) {
  const { data = [], ...load } = useLoad(
    () => api.get("/workouts?limit=50"),
    [reloadKey],
  );
  const [detail, setDetail] = useState(null);
  const open = async (id) => {
    try {
      setDetail(await api.get(`/workouts/${id}`));
    } catch (error) {
      Alert.alert("Could not load workout", error.message);
    }
  };
  const remove = (item) =>
    Alert.alert(
      "Delete workout?",
      `Delete “${item.title}”? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await api.delete(`/workouts/${item.id}`);
              setDetail(null);
              onChanged();
            } catch (error) {
              Alert.alert("Could not delete", error.message);
            }
          },
        },
      ],
    );
  return (
    <Page
      title="Workout history"
      subtitle="Your completed and saved sessions"
      theme={theme}
      onProfile={onProfile}
    >
      <View style={styles.content}>
        <LoadState
          {...load}
          theme={theme}
          empty="No workout history yet. Your completed sessions will show up here."
        >
          <FlatList
            data={data}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ paddingBottom: 160 }}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => open(item.id)}
                style={[styles.listItem, { borderBottomColor: theme.border }]}
              >
                <View>
                  <Text
                    style={[styles.itemTitle, { color: theme.textPrimary }]}
                  >
                    {item.title}
                  </Text>
                  <Text style={[styles.muted, { color: theme.textSecondary }]}>
                    {item.workout_type} · {formatDate(item.started_at)} ·{" "}
                    {formatDuration(item.duration_seconds)}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.status,
                    {
                      color:
                        item.status === "completed"
                          ? theme.success
                          : theme.textSecondary,
                    },
                  ]}
                >
                  {item.status === "completed" ? "Done" : "Draft"}
                </Text>
              </Pressable>
            )}
          />
        </LoadState>
      </View>
      <Modal
        visible={Boolean(detail)}
        animationType="slide"
        onRequestClose={() => setDetail(null)}
      >
        <SafeAreaView
          style={[styles.safe, { backgroundColor: theme.background }]}
        >
          {detail && (
            <ScrollView contentContainerStyle={styles.content}>
              <View style={styles.header}>
                <Text style={[styles.title, { color: theme.textPrimary }]}>
                  Workout detail
                </Text>
                <Button
                  theme={theme}
                  tone="plain"
                  small
                  onPress={() => setDetail(null)}
                >
                  Close
                </Button>
              </View>
              <Card theme={theme}>
                <Text style={[styles.title, { color: theme.textPrimary }]}>
                  {detail.title}
                </Text>
                <Text style={[styles.muted, { color: theme.textSecondary }]}>
                  {detail.workout_type} · {formatDate(detail.started_at)} ·{" "}
                  {formatDuration(detail.duration_seconds)}
                </Text>
                {detail.notes ? (
                  <Text
                    style={[styles.detailValue, { color: theme.textPrimary }]}
                  >
                    {detail.notes}
                  </Text>
                ) : null}
              </Card>
              {detail.exercises?.map((exercise) => (
                <Card key={exercise.id} theme={theme}>
                  <Text
                    style={[styles.itemTitle, { color: theme.textPrimary }]}
                  >
                    {exercise.exercise_name}
                  </Text>
                  {exercise.sets.map((set) => (
                    <Text
                      key={set.id || set.set_number}
                      style={[styles.muted, { color: theme.textSecondary }]}
                    >
                      Set {set.set_number}: {set.reps ?? "—"} reps ·{" "}
                      {set.weight_kg ?? "—"} kg · {set.duration_seconds ?? "—"}{" "}
                      sec
                    </Text>
                  ))}
                </Card>
              ))}
              <View style={styles.buttonRow}>
                <View style={styles.half}>
                  <Button
                    theme={theme}
                    tone="plain"
                    onPress={() => {
                      onEdit(detail);
                      setDetail(null);
                    }}
                  >
                    Edit
                  </Button>
                </View>
                <View style={styles.half}>
                  <Button
                    theme={theme}
                    tone="danger"
                    onPress={() => remove(detail)}
                  >
                    Delete
                  </Button>
                </View>
              </View>
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
    </Page>
  );
}

function Profile({ theme, preference, setPreference, onClose, onLogout }) {
  const { data, ...load } = useLoad(() => api.get("/profile"), []);
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("3");
  useEffect(() => {
    if (data) {
      setName(data.profile?.display_name || "");
      setGoal(String(data.settings?.weekly_workout_goal || 3));
    }
  }, [data]);
  const save = async () => {
    try {
      await api.patch("/profile", { display_name: name });
      await api.patch("/settings", { weekly_workout_goal: Number(goal) });
      Alert.alert("Saved", "Your profile has been updated.");
      load.refresh();
    } catch (error) {
      Alert.alert("Could not save", error.message);
    }
  };
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            Profile & about
          </Text>
          <Button theme={theme} tone="plain" small onPress={onClose}>
            Close
          </Button>
        </View>
        <LoadState {...load} theme={theme} empty={null}>
          {data && (
            <>
              <Card theme={theme}>
                <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                  Your profile
                </Text>
                <Text style={[styles.muted, { color: theme.textSecondary }]}>
                  {data.email}
                </Text>
                <Field
                  label="Display name"
                  value={name}
                  onChangeText={setName}
                  placeholder="Your name"
                  theme={theme}
                />
                <Field
                  label="Weekly workout goal"
                  value={goal}
                  onChangeText={setGoal}
                  placeholder="3"
                  theme={theme}
                  keyboardType="numeric"
                />
                <Button theme={theme} onPress={save}>
                  Save changes
                </Button>
              </Card>
              <Card theme={theme}>
                <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                  Appearance
                </Text>
                <Chips
                  options={["light", "dark", "system"]}
                  selected={preference}
                  onSelect={setPreference}
                  theme={theme}
                />
                <Text style={[styles.muted, { color: theme.textSecondary }]}>
                  Your selection is saved on this device.
                </Text>
              </Card>
              <Card theme={theme}>
                <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                  YeeBuddy
                </Text>
                <Text
                  style={[styles.detailValue, { color: theme.textPrimary }]}
                >
                  Personal Workout Journal · Version 1.0.0
                </Text>
                <Text style={[styles.muted, { color: theme.textSecondary }]}>
                  A focused place to log workouts, notice patterns, and keep
                  moving.
                </Text>
              </Card>
              <Button theme={theme} tone="danger" onPress={onLogout}>
                Log out
              </Button>
            </>
          )}
        </LoadState>
      </ScrollView>
    </SafeAreaView>
  );
}

function Auth({ theme, onSignedIn }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [register, setRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  const submit = async () => {
    if (!supabase)
      return Alert.alert(
        "Configuration needed",
        "Copy .env.example to .env and add your Supabase credentials.",
      );
    setLoading(true);
    const result = register
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (result.error) Alert.alert("Could not continue", result.error.message);
    else if (register && !result.data.session)
      Alert.alert("Check your email", "Confirm your account, then sign in.");
    else onSignedIn();
  };
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <View style={styles.auth}>
        <Text style={[styles.brand, { color: theme.textPrimary }]}>
          YeeBuddy
        </Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Your personal workout journal
        </Text>
        <Card theme={theme} style={{ width: "100%" }}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            {register ? "Create your account" : "Welcome back"}
          </Text>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            theme={theme}
            keyboardType="email-address"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="At least 6 characters"
            theme={theme}
          />
          <Button theme={theme} disabled={loading} onPress={submit}>
            {loading ? "Please wait…" : register ? "Create account" : "Sign in"}
          </Button>
          <Pressable onPress={() => setRegister(!register)}>
            <Text style={[styles.link, { color: theme.accent }]}>
              {register
                ? "Already have an account? Sign in"
                : "New here? Create an account"}
            </Text>
          </Pressable>
        </Card>
        {!configured && (
          <Text style={[styles.configNote, { color: theme.danger }]}>
            Configuration missing. Add mobile/.env and server/.env from their
            examples.
          </Text>
        )}
      </View>
    </SafeAreaView>
  );
}
export default function App() {
  const [session, setSession] = useState(null);
  const [preference, setPreference] = useState("system");
  const [tab, setTab] = useState("home");
  const [profile, setProfile] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(null);
  const [selectedExercise, setSelectedExercise] = useState(null);
  const colorScheme = useColorScheme();
  useEffect(() => {
    AsyncStorage.getItem("yeebuddy-theme").then(
      (value) => value && setPreference(value),
    );
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) =>
      setSession(next),
    );
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    AsyncStorage.setItem("yeebuddy-theme", preference);
  }, [preference]);
  const theme =
    palettes[
      preference === "system"
        ? colorScheme === "dark"
          ? "dark"
          : "light"
        : preference
    ];
  const changed = () => setReloadKey((value) => value + 1);
  const toLog = (exercise) => {
    setEditing(null);
    setSelectedExercise(exercise);
    setTab("log");
  };
  if (!session) return <Auth theme={theme} onSignedIn={() => {}} />;
  if (profile)
    return (
      <Profile
        theme={theme}
        preference={preference}
        setPreference={setPreference}
        onClose={() => setProfile(false)}
        onLogout={() => supabase.auth.signOut()}
      />
    );
  let screen;
  if (tab === "home")
    screen = (
      <Dashboard
        theme={theme}
        reloadKey={reloadKey}
        onProfile={() => setProfile(true)}
        onNewWorkout={() => {
          setEditing(null);
          setTab("log");
        }}
        onOpenWorkout={() => setTab("history")}
      />
    );
  if (tab === "log")
    screen = (
      <WorkoutLog
        theme={theme}
        onProfile={() => setProfile(true)}
        initialWorkout={editing}
        initialExercise={selectedExercise}
        clearInitial={() => setEditing(null)}
        clearInitialExercise={() => setSelectedExercise(null)}
        onSaved={() => {
          changed();
          setTab("history");
        }}
      />
    );
  if (tab === "library")
    screen = (
      <Library theme={theme} onProfile={() => setProfile(true)} onAdd={toLog} />
    );
  if (tab === "progress")
    screen = (
      <Progress
        theme={theme}
        onProfile={() => setProfile(true)}
        reloadKey={reloadKey}
      />
    );
  if (tab === "history")
    screen = (
      <History
        theme={theme}
        onProfile={() => setProfile(true)}
        reloadKey={reloadKey}
        onChanged={changed}
        onEdit={(workout) => {
          setEditing(workout);
          setTab("log");
        }}
      />
    );
  return (
    <View style={[styles.app, { backgroundColor: theme.background }]}>
      {screen}
      <View
        style={[
          styles.tabbar,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        {TABS.map(([id, icon, label]) => (
          <Pressable
            accessibilityRole="tab"
            key={id}
            onPress={() => setTab(id)}
            style={styles.tab}
          >
            <Text
              style={[
                styles.tabIcon,
                { color: tab === id ? theme.accent : theme.textSecondary },
              ]}
            >
              {icon}
            </Text>
            <Text
              style={[
                styles.tabLabel,
                { color: tab === id ? theme.accent : theme.textSecondary },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  app: { flex: 1 },
  safe: { flex: 1 },
  content: { padding: 20, gap: 14, paddingBottom: 108 },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { fontSize: 25, fontWeight: "800" },
  subtitle: { fontSize: 13, marginTop: 2 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
  },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  overline: { fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  bigNumber: { fontSize: 28, fontWeight: "800", marginTop: 3 },
  unit: { fontSize: 14, fontWeight: "500" },
  goalBadge: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
  week: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
  },
  day: { alignItems: "center", gap: 5 },
  dayCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
  },
  dayLabel: { fontSize: 10 },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    overflow: "hidden",
    marginTop: 10,
  },
  progressFill: { height: "100%", borderRadius: 4 },
  stats: { flexDirection: "row", gap: 12 },
  statCard: { flex: 1 },
  statValue: { fontSize: 17, fontWeight: "800", marginTop: 5 },
  cardTitle: { fontSize: 17, fontWeight: "800" },
  itemTitle: { fontSize: 16, fontWeight: "700" },
  muted: { fontSize: 13, lineHeight: 19 },
  button: {
    minHeight: 47,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 15,
  },
  buttonSmall: { minHeight: 34, borderRadius: 10, paddingHorizontal: 11 },
  buttonText: { fontWeight: "800", color: "#fff" },
  buttonTextSmall: { fontSize: 12 },
  center: {
    flex: 1,
    minHeight: 240,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    padding: 25,
  },
  error: { textAlign: "center" },
  field: { gap: 5, marginBottom: 8 },
  label: { fontSize: 12, fontWeight: "700" },
  input: {
    borderWidth: 1,
    minHeight: 45,
    paddingHorizontal: 12,
    borderRadius: 11,
    fontSize: 15,
  },
  textarea: { minHeight: 90, textAlignVertical: "top", paddingTop: 12 },
  chips: { gap: 8, paddingVertical: 5 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 99,
  },
  timerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  timer: { fontSize: 22, fontWeight: "800" },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 3,
  },
  setHeaders: { flexDirection: "row", gap: 7, marginTop: 4 },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  setInput: {
    width: 54,
    height: 36,
    borderWidth: 1,
    borderRadius: 8,
    textAlign: "center",
    fontSize: 13,
  },
  buttonRow: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  modalContent: { flex: 1, paddingHorizontal: 20 },
  listItem: {
    minHeight: 68,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    paddingVertical: 10,
  },
  detailLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginTop: 10,
  },
  detailValue: { fontSize: 15, lineHeight: 22 },
  chart: {
    height: 115,
    marginTop: 9,
    paddingHorizontal: 6,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 5,
    borderBottomWidth: 1,
  },
  chartBar: { flex: 1, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  inlineForm: { flexDirection: "row", gap: 8, marginTop: 6 },
  inlineInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 36,
  },
  heatmap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginVertical: 8,
  },
  heatCell: { width: 18, height: 18, borderRadius: 4 },
  record: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 10,
  },
  status: { fontSize: 12, fontWeight: "800" },
  tabbar: {
    height: 70,
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-around",
    paddingTop: 8,
  },
  tab: { alignItems: "center", minWidth: 48 },
  tabIcon: { fontSize: 22, fontWeight: "700" },
  tabLabel: { fontSize: 10, marginTop: 2, fontWeight: "600" },
  auth: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
    gap: 10,
  },
  brand: { fontSize: 42, fontWeight: "900" },
  link: { textAlign: "center", fontWeight: "700", marginTop: 9 },
  configNote: { textAlign: "center", fontSize: 12, marginTop: 8 },
});
