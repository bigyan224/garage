import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import AppButton from '../../components/AppButton';
import VehicleCard from '../../components/VehicleCard';
import ScooterIcon from '../../components/ScooterIcon';
import { EmptyState, LoadingState } from '../../components/StateViews';
import { isStoreLoaded, syncNow, useLocalState } from '../../data/localStore';
import { searchLocalVehicles } from '../../data/selectors';
import { theme } from '../../theme';

const FILTERS = [
  { value: 'all', label: 'All', icon: 'grid-outline', tint: null, tintBorder: null },
  { value: 'motorcycle', label: 'Motorcycles', icon: 'bicycle', tint: '#EFF6FF', tintBorder: '#BFDBFE' },
  { value: 'scooter', label: 'Scooters', icon: 'speedometer-outline', tint: '#F0FDF4', tintBorder: '#BBF7D0' },
  { value: 'car', label: 'Cars', icon: 'car-sport-outline', tint: '#FFF1F2', tintBorder: '#FECDD3' },
];

export default function VehiclesTab() {
  const state = useLocalState();
  const [input, setInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [type, setType] = useState('all');

  if (!isStoreLoaded()) return <LoadingState message="Loading vehicles…" />;

  const vehicles = searchLocalVehicles(state, activeQuery, type);

  function onSearch() {
    setActiveQuery(input.trim());
  }

  function onClear() {
    setInput('');
    setActiveQuery('');
  }

  const header = (
    <View style={styles.header}>
      {/* Compact search bar: input + inline clear + round search button */}
      <View style={styles.searchBar}>
        <Ionicons name="search" size={20} color={theme.colors.textMuted} style={styles.searchIcon} />
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Plate, name or mobile number…"
          placeholderTextColor={theme.colors.placeholder}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={onSearch}
          style={styles.searchInput}
        />
        {!!input && (
          <Pressable onPress={onClear} hitSlop={8} style={styles.clearIcon}>
            <Ionicons name="close-circle" size={22} color={theme.colors.textMuted} />
          </Pressable>
        )}
        <Pressable onPress={onSearch} style={({ pressed }) => [styles.searchBtn, pressed && styles.pressed]}>
          <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
        </Pressable>
      </View>

      {/* Filters + add, on one slim row */}
      <View style={styles.controlsRow}>
        <View style={styles.chips}>
          {FILTERS.map((f) => {
            const selected = type === f.value;
            return (
              <Pressable
                key={f.value}
                onPress={() => setType(f.value)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.chip,
                  selected && f.tint
                    ? { backgroundColor: f.tint, borderColor: f.tintBorder }
                    : selected && styles.chipSelected,
                  pressed && styles.pressed,
                ]}
              >
                {f.value === 'scooter' ? (
                  <ScooterIcon size={16} color={selected ? theme.colors.primary : theme.colors.textMuted} />
                ) : (
                  <Ionicons
                    name={f.icon}
                    size={15}
                    color={selected ? theme.colors.primary : theme.colors.textMuted}
                  />
                )}
                <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>{f.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          onPress={() => router.push('/register-vehicle')}
          style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addBtnLabel}>Add</Text>
        </Pressable>
      </View>

      {!!vehicles && (
        <Text style={styles.countText}>
          {vehicles.length} {vehicles.length === 1 ? 'vehicle' : 'vehicles'}
          {activeQuery ? ` for “${activeQuery}”` : ''}
        </Text>
      )}
    </View>
  );

  let body;
  if (vehicles.length === 0) {
    body = (
      <View style={styles.emptyWrap}>
        <EmptyState
          message={
            activeQuery
              ? `No vehicle found for “${activeQuery}”.`
              : 'No vehicles in this category yet.'
          }
        />
        <AppButton
          title="Register this vehicle"
          onPress={() =>
            router.push({
              pathname: '/(tabs)/register-vehicle',
              params: activeQuery ? { plate: activeQuery } : {},
            })
          }
        />
      </View>
    );
  } else {
    body = (
      <FlatList
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={() => syncNow().catch(() => {})}
            colors={[theme.colors.primary]}
          />
        }
        data={vehicles}
        keyExtractor={(v) => v._id}
        renderItem={({ item }) => (
          <VehicleCard
            vehicle={item}
            onPress={(v) => router.push({ pathname: '/vehicles/[id]', params: { id: v._id } })}
          />
        )}
      />
    );
  }

  return (
    <View style={styles.screen}>
      {header}
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },

  header: { paddingHorizontal: theme.spacing.md, paddingTop: theme.spacing.md, paddingBottom: theme.spacing.sm },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 16,
    paddingLeft: theme.spacing.md,
    paddingRight: 6,
    minHeight: 54,
    ...theme.shadow,
  },
  searchIcon: { marginRight: theme.spacing.sm },
  searchInput: {
    flex: 1,
    fontSize: theme.fontSize.md + 1,
    color: theme.colors.text,
    paddingVertical: 10,
  },
  clearIcon: { padding: 6 },
  searchBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: theme.spacing.xs,
  },

  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  chips: { flexDirection: 'row', gap: theme.spacing.xs, flexWrap: 'wrap', flex: 1 },
  chip: {
    flexDirection: 'row',
    gap: 5,
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 13,
  },
  chipSelected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipLabel: { fontSize: 13, fontWeight: '700', color: theme.colors.textMuted },
  chipLabelSelected: { color: theme.colors.primary },

  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 36,
    borderRadius: 999,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 13,
    ...theme.shadow,
  },
  addBtnLabel: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  pressed: { opacity: 0.85 },

  countText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
    fontWeight: '600',
    marginTop: theme.spacing.md,
    marginBottom: 2,
  },

  listContent: { paddingHorizontal: theme.spacing.md, paddingTop: theme.spacing.xs, paddingBottom: theme.spacing.md },
  emptyWrap: { padding: theme.spacing.lg },
});
