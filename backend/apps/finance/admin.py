from django.contrib import admin

from .models import Budget, Category, Transaction


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "type", "icon", "color", "user"]
    list_filter = ["type"]
    search_fields = ["name", "user__email"]


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ["date", "type", "amount", "category", "note", "user"]
    list_filter = ["type", "date"]
    search_fields = ["note", "user__email"]
    list_select_related = ["category", "user"]
    raw_id_fields = ["user", "category"]


@admin.register(Budget)
class BudgetAdmin(admin.ModelAdmin):
    list_display = ["month", "category", "amount", "user"]
    list_select_related = ["category", "user"]
    raw_id_fields = ["user", "category"]
