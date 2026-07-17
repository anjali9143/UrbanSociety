import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { Colors, Spacing, BorderRadius, FontSize, ROLE_LABELS, UserRole } from '../../utils/constants';

interface UserProfile {
  id: string;
  name: string;
  phone: string | null;
  role: UserRole;
  account_type: string | null;
  flat_number: string | null;
  created_at: string;
}

export default function AdminUsers() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [filtered, setFiltered] = useState<UserProfile[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');

  const fetchUsers = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setUsers((data || []) as UserProfile[]);
    } catch (error) {
      console.error('Error:', error);
    }
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  useEffect(() => {
    let result = users;
    if (roleFilter !== 'all') result = result.filter((u) => u.role === roleFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((u) => u.name.toLowerCase().includes(q) || u.flat_number?.toLowerCase().includes(q));
    }
    setFiltered(result);
  }, [users, roleFilter, search]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchUsers();
    setRefreshing(false);
  }, [fetchUsers]);

  const ROLE_COLORS: Record<UserRole, string> = {
    resident: Colors.accentTeal,
    admin: Colors.accentCoral,
    provider: Colors.accentAmber,
  };

  const renderUser = ({ item }: { item: UserProfile }) => (
    <View style={styles.card}>
      <View style={[styles.avatar, { backgroundColor: `${ROLE_COLORS[item.role]}20` }]}>
        <Text style={[styles.avatarText, { color: ROLE_COLORS[item.role] }]}>
          {item.name.charAt(0).toUpperCase()}
        </Text>
      </View>
      <View style={styles.userInfo}>
        <Text style={styles.userName}>{item.name}</Text>
        <Text style={styles.userMeta}>
          {item.flat_number ? `Flat ${item.flat_number} • ` : ''}
          {item.account_type ? `${item.account_type.charAt(0).toUpperCase() + item.account_type.slice(1)} • ` : ''}
          {item.phone || 'No phone'}
        </Text>
      </View>
      <View style={[styles.roleBadge, { backgroundColor: `${ROLE_COLORS[item.role]}20` }]}>
        <Text style={[styles.roleText, { color: ROLE_COLORS[item.role] }]}>
          {ROLE_LABELS[item.role]}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Users</Text>
        <Text style={styles.headerCount}>{filtered.length} users</Text>
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color={Colors.outline} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search users..."
          placeholderTextColor={Colors.outline}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Role Filter */}
      <FlatList
        horizontal
        data={['all', 'resident', 'admin', 'provider'] as (UserRole | 'all')[]}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
        keyExtractor={(item) => item}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.filterChip, roleFilter === item && styles.filterChipActive]}
            onPress={() => setRoleFilter(item)}
          >
            <Text style={[styles.filterText, roleFilter === item && styles.filterTextActive]}>
              {item === 'all' ? 'All' : ROLE_LABELS[item as UserRole]}
            </Text>
          </TouchableOpacity>
        )}
      />

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderUser}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primaryContainer} colors={[Colors.primaryContainer]} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={48} color={Colors.outline} />
            <Text style={styles.emptyTitle}>No users found</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.lg, paddingTop: 56, paddingBottom: Spacing.md },
  headerTitle: { fontSize: FontSize.xxl, fontWeight: '700', color: Colors.onSurface },
  headerCount: { fontSize: FontSize.sm, color: Colors.outline },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.lg, marginHorizontal: Spacing.lg, paddingHorizontal: Spacing.md, marginBottom: Spacing.md, gap: 8, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  searchInput: { flex: 1, paddingVertical: 12, color: Colors.onSurface, fontSize: FontSize.md },
  filterRow: { paddingHorizontal: Spacing.lg, marginBottom: Spacing.md, gap: 8 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: BorderRadius.full, backgroundColor: Colors.surfaceContainer, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  filterChipActive: { backgroundColor: Colors.primaryContainer, borderColor: Colors.primaryContainer },
  filterText: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, fontWeight: '500' },
  filterTextActive: { color: Colors.onPrimary, fontWeight: '600' },
  listContent: { paddingHorizontal: Spacing.lg, paddingBottom: 100 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surfaceContainer, borderRadius: BorderRadius.xl, padding: Spacing.md, marginBottom: Spacing.sm, borderWidth: 1, borderColor: 'rgba(70, 69, 85, 0.15)' },
  avatar: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginRight: Spacing.md },
  avatarText: { fontSize: FontSize.lg, fontWeight: '700' },
  userInfo: { flex: 1 },
  userName: { fontSize: FontSize.md, fontWeight: '600', color: Colors.onSurface },
  userMeta: { fontSize: FontSize.sm, color: Colors.onSurfaceVariant, marginTop: 2 },
  roleBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: BorderRadius.full },
  roleText: { fontSize: FontSize.xs, fontWeight: '600' },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: FontSize.lg, color: Colors.onSurfaceVariant, fontWeight: '600', marginTop: Spacing.md },
});
