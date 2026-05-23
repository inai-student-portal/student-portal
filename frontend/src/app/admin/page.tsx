"use client";

import { useState, useEffect } from "react";
import { Container, Title, Tabs, Table, Button, Modal, TextInput, Select, Textarea, Group, Text } from "@mantine/core";
import { adminAPI } from "@/lib/api";
import { useRouter } from "next/navigation";

export default function AdminPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<string | null>("users");
  const [users, setUsers] = useState<any[]>([]);
  const [clubs, setClubs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<"user" | "club">("user");
  const [editingItem, setEditingItem] = useState<any>(null);

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === "users") {
        const data = await adminAPI.listUsers();
        setUsers(data);
      } else if (activeTab === "clubs") {
        const data = await adminAPI.listClubs();
        setClubs(data);
      }
    } catch (error: any) {
      console.error("Failed to load data:", error);
      if (error.message.includes("Admin access required")) {
        alert("У вас нет прав администратора");
        router.push("/login");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = () => {
    setEditingItem(null);
    setModalType("user");
    setModalOpen(true);
  };

  const handleCreateClub = () => {
    setEditingItem(null);
    setModalType("club");
    setModalOpen(true);
  };

  const handleEdit = (item: any, type: "user" | "club") => {
    setEditingItem(item);
    setModalType(type);
    setModalOpen(true);
  };

  const handleDeactivate = async (id: number, type: "user" | "club") => {
    if (!confirm("Вы уверены, что хотите деактивировать?")) return;

    try {
      if (type === "user") {
        await adminAPI.deactivateUser(id);
      } else {
        await adminAPI.deactivateClub(id);
      }
      loadData();
    } catch (error: any) {
      alert(error.message || "Ошибка при деактивации");
    }
  };

  return (
    <Container size="xl" py={40}>
      <Title order={1} mb={30}>Панель администратора</Title>

      <Tabs value={activeTab} onChange={setActiveTab}>
        <Tabs.List>
          <Tabs.Tab value="users">Пользователи</Tabs.Tab>
          <Tabs.Tab value="clubs">Клубы</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="users" pt="xl">
          <Group justify="space-between" mb="md">
            <Title order={2}>Управление пользователями</Title>
            <Button onClick={handleCreateUser}>Создать пользователя</Button>
          </Group>

          {loading ? (
            <Text>Загрузка...</Text>
          ) : (
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>ID</Table.Th>
                  <Table.Th>Email</Table.Th>
                  <Table.Th>ФИО</Table.Th>
                  <Table.Th>Роль</Table.Th>
                  <Table.Th>Группа</Table.Th>
                  <Table.Th>Статус</Table.Th>
                  <Table.Th>Действия</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {users.map((user) => (
                  <Table.Tr key={user.id}>
                    <Table.Td>{user.id}</Table.Td>
                    <Table.Td>{user.email}</Table.Td>
                    <Table.Td>{user.full_name}</Table.Td>
                    <Table.Td>{user.role}</Table.Td>
                    <Table.Td>{user.group || "-"}</Table.Td>
                    <Table.Td>{user.is_active ? "Активен" : "Неактивен"}</Table.Td>
                    <Table.Td>
                      <Group gap="xs">
                        <Button size="xs" variant="light" onClick={() => handleEdit(user, "user")}>
                          Изменить
                        </Button>
                        {user.is_active && (
                          <Button size="xs" color="red" variant="light" onClick={() => handleDeactivate(user.id, "user")}>
                            Деактивировать
                          </Button>
                        )}
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </Tabs.Panel>

        <Tabs.Panel value="clubs" pt="xl">
          <Group justify="space-between" mb="md">
            <Title order={2}>Управление клубами</Title>
            <Button onClick={handleCreateClub}>Создать клуб</Button>
          </Group>

          {loading ? (
            <Text>Загрузка...</Text>
          ) : (
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>ID</Table.Th>
                  <Table.Th>Название</Table.Th>
                  <Table.Th>Slug</Table.Th>
                  <Table.Th>Категория</Table.Th>
                  <Table.Th>Статус</Table.Th>
                  <Table.Th>Действия</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {clubs.map((club) => (
                  <Table.Tr key={club.id}>
                    <Table.Td>{club.id}</Table.Td>
                    <Table.Td>{club.name}</Table.Td>
                    <Table.Td>{club.slug}</Table.Td>
                    <Table.Td>{club.category}</Table.Td>
                    <Table.Td>{club.is_active ? "Активен" : "Неактивен"}</Table.Td>
                    <Table.Td>
                      <Group gap="xs">
                        <Button size="xs" variant="light" onClick={() => handleEdit(club, "club")}>
                          Изменить
                        </Button>
                        {club.is_active && (
                          <Button size="xs" color="red" variant="light" onClick={() => handleDeactivate(club.id, "club")}>
                            Деактивировать
                          </Button>
                        )}
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </Tabs.Panel>
      </Tabs>

      <UserClubModal
        opened={modalOpen}
        onClose={() => setModalOpen(false)}
        type={modalType}
        item={editingItem}
        onSuccess={loadData}
      />
    </Container>
  );
}

// Modal component for creating/editing users and clubs
function UserClubModal({ opened, onClose, type, item, onSuccess }: any) {
  const [formData, setFormData] = useState<any>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (item) {
      setFormData(item);
    } else {
      setFormData({});
    }
  }, [item, opened]);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      if (type === "user") {
        if (item) {
          await adminAPI.updateUser(item.id, formData);
        } else {
          await adminAPI.createUser(formData);
        }
      } else {
        if (item) {
          await adminAPI.updateClub(item.id, formData);
        } else {
          await adminAPI.createClub(formData);
        }
      }
      onSuccess();
      onClose();
    } catch (error: any) {
      alert(error.message || "Ошибка при сохранении");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title={item ? `Редактировать ${type === "user" ? "пользователя" : "клуб"}` : `Создать ${type === "user" ? "пользователя" : "клуб"}`} size="lg">
      {type === "user" ? (
        <>
          <TextInput
            label="Email"
            value={formData.email || ""}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            required
            mb="md"
          />
          {!item && (
            <TextInput
              label="Пароль"
              type="password"
              value={formData.password || ""}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
              mb="md"
            />
          )}
          <TextInput
            label="ФИО"
            value={formData.full_name || ""}
            onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
            required
            mb="md"
          />
          <TextInput
            label="Короткое имя"
            value={formData.short_name || ""}
            onChange={(e) => setFormData({ ...formData, short_name: e.target.value })}
            mb="md"
          />
          <Select
            label="Роль"
            value={formData.role || "student"}
            onChange={(val) => setFormData({ ...formData, role: val })}
            data={[
              { value: "student", label: "Студент" },
              { value: "teacher", label: "Преподаватель" },
              { value: "admin", label: "Администратор" },
            ]}
            mb="md"
          />
          <TextInput
            label="Курс"
            value={formData.course || ""}
            onChange={(e) => setFormData({ ...formData, course: e.target.value })}
            mb="md"
          />
          <TextInput
            label="Группа"
            value={formData.group || ""}
            onChange={(e) => setFormData({ ...formData, group: e.target.value })}
            mb="md"
          />
          <TextInput
            label="Направление"
            value={formData.direction || ""}
            onChange={(e) => setFormData({ ...formData, direction: e.target.value })}
            mb="md"
          />
        </>
      ) : (
        <>
          <TextInput
            label="Название"
            value={formData.name || ""}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            mb="md"
          />
          <TextInput
            label="Slug (URL)"
            value={formData.slug || ""}
            onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
            mb="md"
          />
          <Textarea
            label="Описание"
            value={formData.description || ""}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            mb="md"
            rows={3}
          />
          <TextInput
            label="Категория"
            value={formData.category || ""}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            mb="md"
          />
        </>
      )}

      <Group justify="flex-end" mt="xl">
        <Button variant="light" onClick={onClose}>
          Отмена
        </Button>
        <Button onClick={handleSubmit} loading={loading}>
          {item ? "Сохранить" : "Создать"}
        </Button>
      </Group>
    </Modal>
  );
}
